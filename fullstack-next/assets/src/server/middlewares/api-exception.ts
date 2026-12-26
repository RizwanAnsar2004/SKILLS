export class ApiException extends Error {
  readonly statusCode: number;
  /** seconds until the client may retry (sent as Retry-After on 429) */
  readonly retryAfter: number | null;

  private constructor(statusCode: number, message: string, retryAfter: number | null = null) {
    super(message);
    this.statusCode = statusCode;
    this.retryAfter = retryAfter;
  }

  static create(statusCode: number, message: string) {
    return new ApiException(statusCode, message);
  }

  /** 429 with a Retry-After hint, so clients and proxies know when to come back. */
  static tooManyRequests(resetAt: number, message = "Too many requests. Please try again shortly.") {
    return new ApiException(429, message, Math.max(1, Math.ceil((resetAt - Date.now()) / 1000)));
  }
}
