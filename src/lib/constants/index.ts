// src/lib/constants/index.ts
// ─── Single source of truth for all constants ────────────────────────────────

export const TOKEN = {
  ACCESS_COOKIE:   'sso_access_token',
  REFRESH_COOKIE:  'sso_refresh_token',
  ACCESS_EXPIRY:   15 * 60,              // 15 minutes in seconds
  REFRESH_EXPIRY:  7  * 24 * 60 * 60,   // 7 days in seconds
  AUTH_CODE_EXPIRY: 10 * 60 * 1000,     // 10 minutes in ms
  COOKIE_PATH_REFRESH: '/api/auth/refresh',
} as const

export const ROUTE = {
  LOGIN:     '/login',
  DASHBOARD: '/dashboard',

  // Public routes — no auth required
  PUBLIC: [
    '/login',
    '/oauth/authorize',
    '/oauth/error',
    '/api/auth/login',
    '/api/auth/register',
    '/api/auth/refresh',
    '/api/oauth/',
    '/api/.well-known/',
  ],

  // Admin-only routes
  ADMIN: ['/admin', '/api/admin'],

  // OAuth endpoints — need CORS headers
  CORS_ENABLED: [
    '/api/oauth/token',
    '/api/oauth/introspect',
    '/api/oauth/revoke',
    '/api/oauth/userinfo',
    '/api/oauth/jwks',
    '/api/.well-known/',
  ],
} as const

export const SECURITY = {
  BCRYPT_ROUNDS:        12,
  FINGERPRINT_SALT:     'sso-fp-v1',
  MAX_LOGIN_ATTEMPTS:   5,
  LOCKOUT_WINDOW_MS:    15 * 60 * 1000,   // 15 minutes
  MAX_SESSIONS_PER_USER: 10,
  MAX_REMEMBERED_ACCOUNTS: 5,
  RATE_LIMIT: {
    LOGIN:    { max: 10, windowMs: 60_000 },  // 10/min per IP
    REGISTER: { max: 3,  windowMs: 60_000 },  // 3/min per IP
    REFRESH:  { max: 30, windowMs: 60_000 },  // 30/min per IP
    API:      { max: 100, windowMs: 60_000 }, // 100/min per IP
  },
} as const

export const OAUTH = {
  GRANT_TYPES: ['authorization_code', 'refresh_token', 'client_credentials'] as const,
  SCOPES:      ['openid', 'profile', 'email', 'roles'] as const,
  RESPONSE_TYPES: ['code'] as const,
  CODE_CHALLENGE_METHODS: ['S256', 'plain'] as const,
} as const

export const HTTP_STATUS = {
  OK:                    200,
  CREATED:               201,
  NO_CONTENT:            204,
  BAD_REQUEST:           400,
  UNAUTHORIZED:          401,
  FORBIDDEN:             403,
  NOT_FOUND:             404,
  CONFLICT:              409,
  UNPROCESSABLE:         422,
  TOO_MANY_REQUESTS:     429,
  INTERNAL_SERVER_ERROR: 500,
} as const

export const ERROR_CODE = {
  // Auth
  NO_TOKEN:                'NO_TOKEN',
  INVALID_TOKEN:           'INVALID_TOKEN',
  TOKEN_EXPIRED:           'TOKEN_EXPIRED',
  INVALID_CREDENTIALS:     'INVALID_CREDENTIALS',
  ACCOUNT_PENDING:         'ACCOUNT_PENDING',
  ACCOUNT_REJECTED:        'ACCOUNT_REJECTED',
  ACCOUNT_INACTIVE:        'ACCOUNT_INACTIVE',
  // Authorization
  FORBIDDEN:               'FORBIDDEN',
  INSUFFICIENT_PERMISSION: 'INSUFFICIENT_PERMISSION',
  INSUFFICIENT_ROLE:       'INSUFFICIENT_ROLE',
  // Validation
  VALIDATION_ERROR:        'VALIDATION_ERROR',
  INVALID_REQUEST:         'INVALID_REQUEST',
  // Resources
  NOT_FOUND:               'NOT_FOUND',
  CONFLICT:                'CONFLICT',
  // Rate limiting
  RATE_LIMITED:            'RATE_LIMITED',
  // OAuth
  INVALID_CLIENT:          'INVALID_CLIENT',
  INVALID_GRANT:           'INVALID_GRANT',
  INVALID_SCOPE:           'INVALID_SCOPE',
  UNAUTHORIZED_CLIENT:     'UNAUTHORIZED_CLIENT',
  ACCESS_DENIED:           'ACCESS_DENIED',
} as const
