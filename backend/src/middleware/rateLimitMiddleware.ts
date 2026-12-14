import crypto from 'crypto';
import { Request } from 'express';
import rateLimit from 'express-rate-limit';

function deriveClientQuotaKey(req: Request): string {
  const sessionHeader = req.headers['x-client-session'];
  if (typeof sessionHeader === 'string' && sessionHeader.trim().length > 0) {
    return `sess:${sessionHeader.trim().slice(0, 64)}`;
  }

  const cookieHeader = req.headers.cookie || '';
  const sessionCookieMatch = cookieHeader.match(/oc_session=([^;]+)/);
  if (sessionCookieMatch?.[1]) {
    const hash = crypto.createHash('sha256').update(sessionCookieMatch[1]).digest('hex').slice(0, 16);
    return `auth:${hash}`;
  }

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.length > 10) {
    const hash = crypto.createHash('sha256').update(authHeader).digest('hex').slice(0, 16);
    return `bearer:${hash}`;
  }

  return `ip:${req.ip || 'local'}`;
}

export const generalRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1200,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: deriveClientQuotaKey,
  skip: (req) =>
    req.path === '/health' ||
    req.path === '/api/health' ||
    req.path === '/auth/status' ||
    req.path === '/api/auth/status',
  validate: false,
  message: {
    success: false,
    error: {
      message: 'Too many requests for this session/IP. Please try again later.',
      code: 'RATE_LIMITED',
    },
  },
});

export const aiRateLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 90,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: deriveClientQuotaKey,
  validate: false,
  message: {
    success: false,
    error: {
      message: 'AI rate limit reached. Please wait a moment before sending more requests.',
      code: 'AI_RATE_LIMITED',
    },
  },
});
