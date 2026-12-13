export class ApiError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(statusCode: number, message: string, code = 'API_ERROR', details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, ApiError.prototype);
  }

  static badRequest(message: string, details?: unknown) {
    return new ApiError(400, message, 'BAD_REQUEST', details);
  }

  static unauthorized(message = 'Authentication required') {
    return new ApiError(401, message, 'UNAUTHORIZED');
  }

  static forbidden(message = 'Access forbidden') {
    return new ApiError(403, message, 'FORBIDDEN');
  }

  static notFound(message = 'Resource not found') {
    return new ApiError(404, message, 'NOT_FOUND');
  }

  static tooManyRequests(message = 'Rate limit exceeded. Please try again shortly.') {
    return new ApiError(429, message, 'RATE_LIMITED');
  }

  static upstream(message: string, details?: unknown) {
    return new ApiError(502, message, 'UPSTREAM_ERROR', details);
  }

  static serviceUnavailable(message: string, details?: unknown) {
    return new ApiError(503, message, 'SERVICE_UNAVAILABLE', details);
  }
}
