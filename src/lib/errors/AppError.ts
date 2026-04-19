// src/lib/errors/AppError.ts
import { HTTP_STATUS, ERROR_CODE } from '@/lib/constants'

type ErrorCode = (typeof ERROR_CODE)[keyof typeof ERROR_CODE]
type HttpStatus = (typeof HTTP_STATUS)[keyof typeof HTTP_STATUS]

export class AppError extends Error {
  constructor(
    public readonly code:    ErrorCode,
    public readonly message: string,
    public readonly status:  HttpStatus = HTTP_STATUS.BAD_REQUEST,
    public readonly details?: unknown,
  ) {
    super(message)
    this.name = 'AppError'
    if (Error.captureStackTrace) Error.captureStackTrace(this, AppError)
  }

  static unauthorized(msg = 'Authentication required') {
    return new AppError(ERROR_CODE.NO_TOKEN, msg, HTTP_STATUS.UNAUTHORIZED)
  }
  static invalidToken(msg = 'Token is invalid or expired') {
    return new AppError(ERROR_CODE.INVALID_TOKEN, msg, HTTP_STATUS.UNAUTHORIZED)
  }
  static forbidden(msg = 'Access denied') {
    return new AppError(ERROR_CODE.FORBIDDEN, msg, HTTP_STATUS.FORBIDDEN)
  }
  static notFound(resource: string) {
    return new AppError(ERROR_CODE.NOT_FOUND, `${resource} not found`, HTTP_STATUS.NOT_FOUND)
  }
  static conflict(msg: string) {
    return new AppError(ERROR_CODE.CONFLICT, msg, HTTP_STATUS.CONFLICT)
  }
  static validation(msg: string, details?: unknown) {
    return new AppError(ERROR_CODE.VALIDATION_ERROR, msg, HTTP_STATUS.UNPROCESSABLE, details)
  }
  static rateLimited(msg = 'Too many requests. Please try again later.') {
    return new AppError(ERROR_CODE.RATE_LIMITED, msg, HTTP_STATUS.TOO_MANY_REQUESTS)
  }
  static invalidCredentials() {
    return new AppError(ERROR_CODE.INVALID_CREDENTIALS, 'Invalid credentials', HTTP_STATUS.UNAUTHORIZED)
  }
  static accountPending() {
    return new AppError(ERROR_CODE.ACCOUNT_PENDING, 'Account awaiting admin approval', HTTP_STATUS.FORBIDDEN)
  }
  static accountInactive() {
    return new AppError(ERROR_CODE.ACCOUNT_INACTIVE, 'Account has been deactivated', HTTP_STATUS.FORBIDDEN)
  }
  static accountRejected() {
    return new AppError(ERROR_CODE.ACCOUNT_REJECTED, 'Account registration was rejected', HTTP_STATUS.FORBIDDEN)
  }
  static invalidClient(desc?: string) {
    return new AppError(ERROR_CODE.INVALID_CLIENT, desc || 'Client authentication failed', HTTP_STATUS.UNAUTHORIZED)
  }
  static invalidGrant(desc?: string) {
    return new AppError(ERROR_CODE.INVALID_GRANT, desc || 'Authorization grant is invalid', HTTP_STATUS.BAD_REQUEST)
  }
  static accessDenied(desc?: string) {
    return new AppError(ERROR_CODE.ACCESS_DENIED, desc || 'Resource owner denied the request', HTTP_STATUS.FORBIDDEN)
  }

  toJSON() {
    return {
      success: false,
      error: this.message,
      code:  this.code,
      ...(this.details ? { details: this.details } : {}),
    }
  }
}

// ─── Alias used by services (Errors.xyz) ────────────────────────────────────
export const Errors = {
  unauthorized:      AppError.unauthorized.bind(AppError),
  invalidToken:      AppError.invalidToken.bind(AppError),
  tokenExpired:      () => new AppError(ERROR_CODE.TOKEN_EXPIRED, 'Token has expired', HTTP_STATUS.UNAUTHORIZED),
  forbidden:         AppError.forbidden.bind(AppError),
  notFound:          AppError.notFound.bind(AppError),
  conflict:          AppError.conflict.bind(AppError),
  validation:        AppError.validation.bind(AppError),
  rateLimited:       AppError.rateLimited.bind(AppError),
  invalidCredentials: AppError.invalidCredentials.bind(AppError),
  accountPending:    AppError.accountPending.bind(AppError),
  accountInactive:   AppError.accountInactive.bind(AppError),
  accountRejected:   AppError.accountRejected.bind(AppError),
  invalidClient:     AppError.invalidClient.bind(AppError),
  invalidGrant:      AppError.invalidGrant.bind(AppError),
  accessDenied:      AppError.accessDenied.bind(AppError),
  tokenExpired:      () => new AppError(ERROR_CODE.TOKEN_EXPIRED, "Token has expired", HTTP_STATUS.UNAUTHORIZED),
  internal:          () => new AppError("INTERNAL_ERROR" as any, "An internal error occurred", HTTP_STATUS.INTERNAL_SERVER_ERROR),
  csrfMismatch:      () => new AppError(ERROR_CODE.FORBIDDEN, 'CSRF token mismatch', HTTP_STATUS.FORBIDDEN),
}
