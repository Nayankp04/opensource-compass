import axios from 'axios';
import crypto from 'crypto';
import {
  env,
  isGitHubOAuthConfigured,
  resolvedSessionSecret,
} from '../../config/env';
import { userRepository } from '../../repositories/userRepository';
import { ApiError } from '../../utils/ApiError';
import { logger } from '../../utils/logger';

interface OAuthStateEntry {
  createdAt: number;
  includePrivateRepos: boolean;
  returnPath: string;
}

interface EncryptedTokenRecord {
  iv: string;
  tag: string;
  ciphertext: string;
  scopes: string[];
  updatedAt: number;
}

export interface SessionTokenPayload {
  uid: string;
  githubId: number;
  githubUsername: string;
  email: string;
  displayName: string;
  avatar: string;
  jti: string;
  iat: number;
  exp: number;
}

const STATE_TTL_MS = 10 * 60 * 1000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const oauthStates = new Map<string, OAuthStateEntry>();
const serverGitHubTokens = new Map<string, EncryptedTokenRecord>();
const revokedSessionJtis = new Set<string>();

function deriveAesKey(): Buffer {
  return crypto.createHash('sha256').update(resolvedSessionSecret).digest();
}

function encryptSecret(plaintext: string): { iv: string; tag: string; ciphertext: string } {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', deriveAesKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    ciphertext: encrypted.toString('base64'),
  };
}

function decryptSecret(record: EncryptedTokenRecord): string {
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    deriveAesKey(),
    Buffer.from(record.iv, 'base64')
  );
  decipher.setAuthTag(Buffer.from(record.tag, 'base64'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(record.ciphertext, 'base64')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  return Buffer.from(padded, 'base64').toString('utf8');
}

export const githubOAuthService = {
  isConfigured(): boolean {
    return isGitHubOAuthConfigured;
  },

  createAuthorizationUrl(options: {
    includePrivateRepos?: boolean;
    returnPath?: string;
    loginHint?: string;
  } = {}): { url: string; state: string; scopes: string[] } {
    if (!isGitHubOAuthConfigured) {
      throw ApiError.badRequest(
        'GitHub OAuth is not configured on the backend. Set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET in backend/.env.'
      );
    }

    // Prune expired states
    const now = Date.now();
    for (const [key, val] of oauthStates.entries()) {
      if (now - val.createdAt > STATE_TTL_MS) {
        oauthStates.delete(key);
      }
    }

    const state = crypto.randomBytes(24).toString('hex');
    const includePrivateRepos = Boolean(options.includePrivateRepos);
    const scopes = includePrivateRepos
      ? ['read:user', 'user:email', 'repo']
      : ['read:user', 'user:email'];

    const safeReturnPath =
      options.returnPath && options.returnPath.startsWith('/')
        ? options.returnPath
        : '/analyzing';

    oauthStates.set(state, {
      createdAt: now,
      includePrivateRepos,
      returnPath: safeReturnPath,
    });

    const params = new URLSearchParams({
      client_id: env.GITHUB_CLIENT_ID,
      redirect_uri: env.GITHUB_OAUTH_CALLBACK_URL,
      scope: scopes.join(' '),
      state,
      allow_signup: 'true',
      prompt: 'consent',
    });
    if (options.loginHint?.trim()) {
      params.set('login', options.loginHint.trim());
    }

    return {
      url: `https://github.com/login/oauth/authorize?${params.toString()}`,
      state,
      scopes,
    };
  },

  validateAndConsumeState(state: string): OAuthStateEntry {
    const entry = oauthStates.get(state);
    oauthStates.delete(state);
    if (!entry) {
      throw ApiError.unauthorized('Invalid or already used GitHub OAuth state parameter (CSRF check failed).');
    }
    if (Date.now() - entry.createdAt > STATE_TTL_MS) {
      throw ApiError.unauthorized('GitHub OAuth state expired. Please restart sign-in.');
    }
    return entry;
  },

  signSessionToken(
    payload: Omit<SessionTokenPayload, 'jti' | 'iat' | 'exp'>
  ): { token: string; jti: string; expiresAt: number } {
    const iat = Date.now();
    const exp = iat + SESSION_TTL_MS;
    const jti = crypto.randomUUID();
    const fullPayload: SessionTokenPayload = {
      ...payload,
      jti,
      iat,
      exp,
    };

    const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const body = base64UrlEncode(JSON.stringify(fullPayload));
    const sig = base64UrlEncode(
      crypto
        .createHmac('sha256', resolvedSessionSecret)
        .update(`${header}.${body}`)
        .digest()
    );

    return {
      token: `${header}.${body}.${sig}`,
      jti,
      expiresAt: exp,
    };
  },

  verifySessionToken(token: string): SessionTokenPayload | null {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, body, sig] = parts;

    const expectedSig = base64UrlEncode(
      crypto
        .createHmac('sha256', resolvedSessionSecret)
        .update(`${header}.${body}`)
        .digest()
    );

    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }

    try {
      const payload = JSON.parse(base64UrlDecode(body)) as SessionTokenPayload;
      if (!payload.uid || !payload.jti || typeof payload.exp !== 'number') return null;
      if (Date.now() > payload.exp) return null;
      if (revokedSessionJtis.has(payload.jti)) return null;
      return payload;
    } catch {
      return null;
    }
  },

  storeGitHubToken(uid: string, accessToken: string, scopes: string[]) {
    const encrypted = encryptSecret(accessToken);
    serverGitHubTokens.set(uid, {
      ...encrypted,
      scopes,
      updatedAt: Date.now(),
    });
  },

  getGitHubToken(uid: string): string | null {
    const rec = serverGitHubTokens.get(uid);
    if (!rec) return null;
    try {
      return decryptSecret(rec);
    } catch {
      return null;
    }
  },

  getGrantedScopes(uid: string): string[] {
    return serverGitHubTokens.get(uid)?.scopes || [];
  },

  async handleCallback(params: { code: string; state: string }) {
    if (!isGitHubOAuthConfigured) {
      throw ApiError.badRequest(
        'GitHub OAuth is not configured on the backend. Set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET.'
      );
    }

    const stateEntry = this.validateAndConsumeState(params.state);

    const tokenRes = await axios.post<{
      access_token?: string;
      scope?: string;
      token_type?: string;
      error?: string;
      error_description?: string;
    }>(
      'https://github.com/login/oauth/access_token',
      {
        client_id: env.GITHUB_CLIENT_ID,
        client_secret: env.GITHUB_CLIENT_SECRET,
        code: params.code,
        redirect_uri: env.GITHUB_OAUTH_CALLBACK_URL,
      },
      {
        timeout: 12000,
        headers: {
          Accept: 'application/json',
        },
      }
    );

    const accessToken = tokenRes.data?.access_token;
    if (!accessToken) {
      throw ApiError.unauthorized(
        tokenRes.data?.error_description ||
          tokenRes.data?.error ||
          'Failed to exchange GitHub authorization code for access token.'
      );
    }

    const scopes = (tokenRes.data.scope || '')
      .split(/[,\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const [ghUserRes, ghEmailsRes] = await Promise.all([
      axios.get<{
        id: number;
        login: string;
        name: string | null;
        avatar_url: string;
        html_url: string;
        email: string | null;
      }>('https://api.github.com/user', {
        timeout: 10000,
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: 'application/vnd.github+json',
          'User-Agent': 'OpenSource-Compass/1.0',
        },
      }),
      axios
        .get<Array<{ email: string; primary: boolean; verified: boolean }>>(
          'https://api.github.com/user/emails',
          {
            timeout: 10000,
            headers: {
              Authorization: `Bearer ${accessToken}`,
              Accept: 'application/vnd.github+json',
              'User-Agent': 'OpenSource-Compass/1.0',
            },
          }
        )
        .catch(() => ({ data: [] as Array<{ email: string; primary: boolean; verified: boolean }> })),
    ]);

    const ghUser = ghUserRes.data;
    const verifiedEmails = ghEmailsRes.data.filter((e) => e.verified);
    const verifiedGmail = verifiedEmails.find((e) =>
      /@gmail\.com$/i.test(e.email)
    );
    const verifiedPrimary = verifiedEmails.find((e) => e.primary);
    const resolvedVerifiedEmail =
      verifiedPrimary?.email || verifiedGmail?.email || verifiedEmails[0]?.email;

    if (!resolvedVerifiedEmail && !ghUser.email) {
      throw ApiError.forbidden(
        'Your GitHub account must have a verified email address (such as a verified Gmail) before signing in.'
      );
    }

    const primaryEmail = resolvedVerifiedEmail || String(ghUser.email);

    const uid = `github_${ghUser.id}`;
    this.storeGitHubToken(uid, accessToken, scopes);

    const existing = await userRepository.getByUid(uid);
    const now = new Date().toISOString();
    const user = await userRepository.upsert({
      uid,
      githubId: ghUser.id,
      displayName: ghUser.name || ghUser.login,
      email: primaryEmail,
      emailVerified: Boolean(resolvedVerifiedEmail),
      avatar: ghUser.avatar_url || '',
      githubUsername: ghUser.login,
      githubProfileUrl: ghUser.html_url || `https://github.com/${ghUser.login}`,
      authProvider: 'github',
      grantedScopes: scopes,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    });

    const session = this.signSessionToken({
      uid: user.uid,
      githubId: ghUser.id,
      githubUsername: user.githubUsername,
      email: user.email,
      displayName: user.displayName,
      avatar: user.avatar,
    });

    return {
      user,
      sessionToken: session.token,
      expiresAt: session.expiresAt,
      returnPath: stateEntry.returnPath,
      includePrivateRepos: stateEntry.includePrivateRepos,
    };
  },

  async revokeSession(uid?: string, jti?: string): Promise<{ githubTokenRevoked: boolean }> {
    if (jti) {
      revokedSessionJtis.add(jti);
    }

    let githubTokenRevoked = false;
    if (uid) {
      const ghToken = this.getGitHubToken(uid);
      serverGitHubTokens.delete(uid);

      if (ghToken && isGitHubOAuthConfigured) {
        try {
          const basic = Buffer.from(
            `${env.GITHUB_CLIENT_ID}:${env.GITHUB_CLIENT_SECRET}`
          ).toString('base64');
          const authHeaders = {
            Authorization: `Basic ${basic}`,
            Accept: 'application/vnd.github+json',
            'User-Agent': 'OpenSource-Compass/1.0',
          };
          // Revoke both token and OAuth grant so next sign-in requires re-authorization / allows account switching
          await axios
            .delete(`https://api.github.com/applications/${env.GITHUB_CLIENT_ID}/grant`, {
              timeout: 8000,
              headers: authHeaders,
              data: { access_token: ghToken },
            })
            .catch(() => null);
          await axios.delete(
            `https://api.github.com/applications/${env.GITHUB_CLIENT_ID}/token`,
            {
              timeout: 8000,
              headers: authHeaders,
              data: { access_token: ghToken },
            }
          );
          githubTokenRevoked = true;
        } catch (err) {
          logger.warn('GitHub OAuth token revocation failed during logout', {
            error: err instanceof Error ? err.message : String(err),
          });
        }
      }
    }

    return { githubTokenRevoked };
  },
};
