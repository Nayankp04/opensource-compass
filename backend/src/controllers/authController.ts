import { Request, Response } from 'express';
import { getAIStatusConfig } from '../config/aiConfig';
import { env, isGitHubOAuthConfigured } from '../config/env';
import { isFirestoreAvailable } from '../config/firebaseAdmin';
import { profileRepository } from '../repositories/profileRepository';
import { userRepository } from '../repositories/userRepository';
import { githubOAuthService } from '../services/github/githubOAuthService';
import { ApiError } from '../utils/ApiError';
import { logger } from '../utils/logger';

let onGitHubAuthenticatedHook:
  | ((uid: string, githubUsername: string) => void)
  | null = null;

export function registerPostAuthAnalysisHook(
  hook: (uid: string, githubUsername: string) => void
) {
  onGitHubAuthenticatedHook = hook;
}

export const authController = {
  getAuthStatus(_req: Request, res: Response) {
    const aiStatus = getAIStatusConfig();
    res.json({
      success: true,
      data: {
        githubOAuthConfigured: isGitHubOAuthConfigured,
        groqConfigured: aiStatus.groqConfigured,
        aiProvider: aiStatus.activeProvider,
        activeAiProvider: aiStatus.activeProvider,
        groqModel: aiStatus.model,
        firestoreConfigured: isFirestoreAvailable(),
        authMode: 'github-oauth-mandatory',
        callbackUrl: env.GITHUB_OAUTH_CALLBACK_URL,
      },
    });
  },

  startGitHubOAuth(req: Request, res: Response) {
    const includePrivateRepos = req.query.includePrivate === 'true';
    const returnPath = req.query.returnPath ? String(req.query.returnPath) : '/analyzing';
    const loginHint = req.query.loginHint ? String(req.query.loginHint).trim() : undefined;
    const mode = req.query.mode ? String(req.query.mode) : 'redirect';

    if (!isGitHubOAuthConfigured) {
      const msg =
        'GitHub OAuth is not configured. Add GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET to backend/.env.';
      if (mode === 'json') {
        res.status(503).json({
          success: false,
          error: { code: 'GITHUB_OAUTH_UNCONFIGURED', message: msg },
        });
        return;
      }
      res.redirect(
        `${env.FRONTEND_URL.split(',')[0].trim()}/login?error=${encodeURIComponent(msg)}`
      );
      return;
    }

    const { url, scopes } = githubOAuthService.createAuthorizationUrl({
      includePrivateRepos,
      returnPath,
      loginHint,
    });

    if (mode === 'json') {
      res.json({ success: true, data: { authorizeUrl: url, scopes } });
      return;
    }

    res.redirect(url);
  },

  async handleGitHubCallback(req: Request, res: Response) {
    const frontendBase = env.FRONTEND_URL.split(',')[0].trim();

    if (req.query.error) {
      const desc = String(req.query.error_description || req.query.error);
      res.redirect(`${frontendBase}/login?error=${encodeURIComponent(desc)}`);
      return;
    }

    const code = req.query.code ? String(req.query.code) : '';
    const state = req.query.state ? String(req.query.state) : '';

    if (!code || !state) {
      res.redirect(
        `${frontendBase}/login?error=${encodeURIComponent('Missing GitHub OAuth code or state.')}`
      );
      return;
    }

    try {
      const result = await githubOAuthService.handleCallback({ code, state });

      // Start asynchronous developer intelligence analysis immediately upon login
      if (onGitHubAuthenticatedHook && result.user.githubUsername) {
        onGitHubAuthenticatedHook(result.user.uid, result.user.githubUsername);
      }

      // Pass short-lived session token in URL fragment so it is never sent in server logs/Referrer
      const hash = new URLSearchParams({
        token: result.sessionToken,
        returnPath: result.returnPath,
      }).toString();

      res.redirect(`${frontendBase}/auth/callback#${hash}`);
    } catch (err) {
      logger.error('GitHub OAuth callback failed', {
        error: err instanceof Error ? err.message : String(err),
      });
      const rawMsg = err instanceof Error ? err.message : '';
      const userSafeMsg = /verified email/i.test(rawMsg)
        ? rawMsg
        : /state|csrf|expired|code/i.test(rawMsg)
          ? 'Your GitHub authorization session expired. Please click Continue with GitHub to try again.'
          : 'GitHub sign-in could not be completed. Please try again.';
      res.redirect(`${frontendBase}/login?error=${encodeURIComponent(userSafeMsg)}`);
    }
  },

  async logout(req: Request, res: Response) {
    const result = await githubOAuthService.revokeSession(req.user?.uid, req.user?.sessionJti);
    res.json({
      success: true,
      data: {
        loggedOut: true,
        githubTokenRevoked: result.githubTokenRevoked,
      },
    });
  },

  async me(req: Request, res: Response) {
    if (!req.user) {
      throw ApiError.unauthorized();
    }
    const [user, profile] = await Promise.all([
      userRepository.getByUid(req.user.uid),
      profileRepository.getByUid(req.user.uid),
    ]);

    res.json({
      success: true,
      data: {
        user: user || {
          uid: req.user.uid,
          email: req.user.email,
          displayName: req.user.displayName || 'Developer',
          avatar: '',
          githubUsername: req.user.githubUsername || profile?.githubUsername || '',
          authProvider: req.user.authProvider,
        },
        profile,
        authProvider: req.user.authProvider,
        persistenceMode: isFirestoreAvailable() ? 'firestore' : 'in-memory',
      },
    });
  },
};
