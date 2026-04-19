# SSO Portal — Architecture & Clean Code Guide

## Project Structure

```
src/
├── app/                          Next.js App Router pages & API routes
│   ├── api/
│   │   ├── .well-known/          OIDC Discovery document
│   │   ├── auth/                 Core auth endpoints
│   │   │   ├── login/            POST — credential login
│   │   │   ├── register/         POST — self-registration
│   │   │   ├── refresh/          POST — token rotation
│   │   │   ├── logout/           POST — session revocation
│   │   │   ├── me/               GET  — current user + roles
│   │   │   ├── sessions/         GET/DELETE — multi-device management
│   │   │   ├── change-password/  POST — password update
│   │   │   └── nik-redirect/     GET  — NIK login flow helper
│   │   ├── oauth/                OAuth2 / OIDC endpoints
│   │   │   ├── authorize/        GET/POST — authorization code flow
│   │   │   ├── token/            POST — all grant types
│   │   │   ├── userinfo/         GET/POST — user claims
│   │   │   ├── introspect/       POST — token validation
│   │   │   ├── revoke/           POST — token revocation
│   │   │   ├── logout/           GET/POST — RP-initiated logout
│   │   │   ├── jwks/             GET  — public keys
│   │   │   └── app-info/         GET  — public app metadata
│   │   └── admin/                Admin-only API (SSO admin required)
│   │       ├── users/            User management + approval
│   │       └── apps/             Application + role management
│   ├── dashboard/                Protected user pages
│   ├── admin/                    Protected admin pages
│   ├── login/                    SSO login page
│   └── oauth/authorize/          OAuth2 consent page
│
├── components/                   React components
│   ├── layout/                   ThemeProvider, DashboardLayout
│   ├── ui/                       ThemeToggle
│   ├── dashboard/                User-facing page components
│   └── admin/                    Admin page components
│
└── lib/                          Business logic — no Next.js dependencies
    ├── constants/                Single source of truth for all magic values
    │   └── index.ts              ROUTE, TOKEN, SECURITY, HTTP_STATUS, ERROR_CODE
    ├── errors/
    │   ├── AppError.ts           Typed error class + Errors alias
    │   └── apiHandler.ts         Route wrapper — centralizes error handling
    ├── guards/
    │   ├── security.ts           Rate limiting, IP, lockout, session limits
    │   └── routeGuards.ts        requireAuth(), requireAdmin(), requireOwnership()
    ├── validation/
    │   └── schemas.ts            All Zod schemas + parseBody() helper
    ├── repositories/             Data access layer — all Prisma queries here
    │   ├── UserRepository.ts     User CRUD + role queries
    │   └── ApplicationRepository.ts  App CRUD + secret rotation
    ├── services/                 Business logic layer
    │   ├── AuthService.ts        Login, register, refresh, logout, password
    │   └── OAuthService.ts       Authorization codes, token grants
    ├── security/
    │   ├── guards.ts             CSRF, redirect validation, client auth
    │   └── rateLimiter.ts        In-memory rate limiter (swap for Redis)
    ├── token.ts                  JWT sign/verify + fingerprinting
    ├── prisma.ts                 DB client singleton
    ├── sso-client.ts             SDK for client applications
    └── sso-server-auth.ts        Server-side auth helper for client apps
```

## URL Protection — Defense in Depth

Every request passes through 6 independent security layers:

```
Request
  │
  ▼
[1] Middleware: Pattern Filter
    - Blocks path traversal (..)
    - Blocks null bytes (%00)
    - Blocks XSS probes (<script, javascript:)
    - Rejects URLs > 2048 chars
  │
  ▼
[2] Middleware: Public Route Whitelist
    - Only explicitly listed paths bypass auth
    - Everything else requires a valid token
  │
  ▼
[3] Middleware: Token Verification
    - httpOnly cookie (XSS-proof) or Bearer header
    - Invalid/expired token → delete cookie + redirect to login
    - Security headers added to every response
  │
  ▼
[4] Middleware: Role Enforcement
    - /admin/* requires isSsoAdmin = true
    - 404-like redirect for non-admins (doesn't reveal page exists)
  │
  ▼
[5] Route Handler: requireAuth() double-check
    - Re-verifies token payload
    - Ensures x-user-id header matches token sub
    - Prevents header injection attacks
  │
  ▼
[6] Service Layer: Business rule checks
    - IDOR: userId scoped queries (can only see own data)
    - Account state: PENDING / REJECTED / INACTIVE blocks access
    - Permission checks before any write operation
    - Rate limiting by IP + credential
```

## Clean Code Principles Applied

### Single Responsibility
- `AppError` — typed errors only
- `apiHandler` — error handling only
- `UserRepository` — database queries only
- `AuthService` — auth business logic only

### Open/Closed (constants)
All magic values live in `constants/index.ts`. Adding a new rate limit
or route requires changing one file only.

### Dependency Inversion
Route handlers depend on abstractions (Repository, Service), not Prisma directly.
This makes testing and swapping implementations straightforward.

### Don't Repeat Yourself
- Validation: all schemas in one file, shared `parseBody()` helper
- Auth checks: `requireAuth()` used by every protected route
- Cookie setting: one place in login/refresh routes

### Fail Fast
Errors are thrown early and caught by `apiHandler`. No nested try/catch,
no manual `if (!x) return NextResponse.json(...)` in route handlers.

## Security Headers

Every response includes:
| Header | Value |
|---|---|
| X-Content-Type-Options | nosniff |
| X-Frame-Options | DENY |
| X-XSS-Protection | 1; mode=block |
| Referrer-Policy | strict-origin-when-cross-origin |
| HSTS (production) | max-age=63072000; includeSubDomains |

## Token Security Model

```
Login → Access Token (JWT, 15min, httpOnly cookie, path=/)
      → Refresh Token (opaque, 7 days, httpOnly cookie, path=/api/auth/refresh)

Access Token:
  - httpOnly: JS cannot read it (XSS-proof)
  - SameSite=Lax: sent only on same-site requests (CSRF-proof)
  - Contains: userId, email, username, sessionId, fingerprint, isSsoAdmin

Refresh Token:
  - Cookie path restricted to /api/auth/refresh only
    → Browser never sends it to /api/auth/login, /api/oauth/*, etc.
  - Token rotation: old token revoked immediately on use
  - Reuse detection: if revoked token is presented, ALL user tokens are revoked

OAuth App Token (issued to client apps via /api/oauth/token):
  - Contains: userId, email, role, permissions for that specific app
  - Audience = clientId (app-specific)
  - Verified by app via /api/oauth/introspect (server-to-server)
```

## Rate Limiting Strategy

| Endpoint | Limit | Window | Block |
|---|---|---|---|
| Login (by IP) | 20 | 15 min | 15 min |
| Login (by credential) | 10 | 15 min | 30 min |
| Register | 3 | 1 hour | 1 hour |
| Token refresh | 60 | 1 hour | — |
| Password change | 5 | 1 hour | 1 hour |
| OAuth token | 100 | 1 hour | — |
| API (general) | 300 | 1 min | — |

> **Production note**: Replace the in-memory store in `rateLimiter.ts`
> with Redis (ioredis + Upstash) for multi-instance deployments.
