import { NextFunction, Request, Response } from 'express';
import { firebaseAuth } from '../config/firebaseAdmin';
import { env } from '../config/env';
import { githubOAuthService } from '../services/github/githubOAuthService';
import { ApiError } from '../utils/ApiError';

export interface AuthenticatedUser {
  uid: string;
  email: string;
  displayName?: string;
  githubUsername?: string;
  githubId?: number;
  sessionJti?: string;
  authProvider: 'github' | 'firebase' | 'test';
  isDemoUser?: boolean;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

async function resolveUserFromRequest(req: Request): Promise<AuthenticatedUser | null> {
  const authHeader = req.headers.authorization;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();

    // 1. Verify backend-issued GitHub OAuth session token
    const session = githubOAuthService.verifySessionToken(token);
    if (session) {
      return {
        uid: session.uid,
        email: session.email,
        displayName: session.displayName,
        githubUsername: session.githubUsername,
        githubId: session.githubId,
        sessionJti: session.jti,
        authProvider: 'github',
        isDemoUser: false,
      };
    }

    // 2. Verify Firebase ID token when configured
    if (firebaseAuth) {
      try {
        const decoded = await firebaseAuth.verifyIdToken(token);
        return {
          uid: decoded.uid,
          email: decoded.email || '',
          displayName: decoded.name || decoded.email?.split('@')[0],
          authProvider: 'firebase',
          isDemoUser: false,
        };
      } catch {
        // Fall through to test-only guard or 401
      }
    }

    // 3. Automated test harness token (strictly restricted to NODE_ENV === 'test')
    if (env.NODE_ENV === 'test' && token.startsWith('demo-')) {
      const uid = token.replace(/^demo-/, '') || 'test-developer';
      return {
        uid,
        email: `${uid}@test.opensourcecompass.dev`,
        displayName: 'Test Developer',
        githubUsername: 'octocat',
        authProvider: 'test',
        isDemoUser: true,
      };
    }

    throw ApiError.unauthorized('Invalid or expired GitHub session token. Please sign in with GitHub.');
  }

  return null;
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const user = await resolveUserFromRequest(req);
    if (!user) {
      return next(ApiError.unauthorized('GitHub authentication required. Please sign in with GitHub.'));
    }
    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const user = await resolveUserFromRequest(req);
    if (user) {
      req.user = user;
    }
    return next();
  } catch {
    return next();
  }
}
