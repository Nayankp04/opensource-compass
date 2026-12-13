import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { ApiError } from '../utils/ApiError';
import { logger } from '../utils/logger';
import { env } from '../config/env';

export function notFoundMiddleware(req: Request, _res: Response, next: NextFunction) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

export function errorMiddleware(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
) {
  if (err instanceof ApiError) {
    logger.warn('Handled API error', {
      path: req.originalUrl,
      statusCode: err.statusCode,
      code: err.code,
      message: err.message,
    });
    return res.status(err.statusCode).json({
      success: false,
      error: {
        message: err.message,
        code: err.code,
        ...(err.details ? { details: err.details } : {}),
      },
    });
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      error: {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        details: err.flatten(),
      },
    });
  }

  logger.error('Unhandled server error', {
    path: req.originalUrl,
    error: err.message,
    stack: env.NODE_ENV === 'development' ? err.stack : undefined,
  });

  return res.status(500).json({
    success: false,
    error: {
      message:
        env.NODE_ENV === 'production'
          ? 'An unexpected internal error occurred.'
          : err.message || 'Internal server error',
      code: 'INTERNAL_ERROR',
    },
  });
}
