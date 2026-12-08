// One error type for every "expected" failure (bad input, not allowed, not found...).
// Services throw it; the error middleware turns it into a JSON response.
// Anything that is NOT an AppError is treated as a bug and returns 500.
export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = "AppError";
  }

  static badRequest(message = "Bad request", code = "BAD_REQUEST") {
    return new AppError(400, code, message);
  }

  static unauthorized(message = "Not authenticated", code = "UNAUTHORIZED") {
    return new AppError(401, code, message);
  }

  static forbidden(message = "Not allowed", code = "FORBIDDEN") {
    return new AppError(403, code, message);
  }

  static notFound(message = "Not found", code = "NOT_FOUND") {
    return new AppError(404, code, message);
  }

  static conflict(message = "Conflict", code = "CONFLICT") {
    return new AppError(409, code, message);
  }

  static tooManyRequests(message = "Too many requests", code = "RATE_LIMITED") {
    return new AppError(429, code, message);
  }
}
