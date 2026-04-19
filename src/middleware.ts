// src/middleware.ts
/**
 * Central Security Middleware — runs before EVERY request.
 *
 * Order of checks:
 *  1. Block dangerous URL patterns (path traversal, XSS probes, oversized URIs)
 *  2. CORS preflight for OAuth endpoints
 *  3. Whitelist public routes (no auth required)
 *  4. Enforce authentication (httpOnly cookie or Bearer token)
 *  5. Enforce admin-only routes
 *  6. Inject verified user context into request headers
 *  7. Attach security response headers to every response
 */
import { NextRequest, NextResponse } from 'next/server'
import { verifyAccessToken } from '@/lib/token'
import { ROUTE, TOKEN } from '@/lib/constants'

// ── Patterns that signal malicious URL construction ──────────────────────────
const BLOCKED_URL_PATTERNS = [/\.\./, /\0/, /%00/, /<script/i, /javascript:/i, /on\w+=.*/i]

function isUrlSafe(pathname: string): boolean {
  return !BLOCKED_URL_PATTERNS.some(p => p.test(pathname))
}

// ── Security response headers added to every response ────────────────────────
function withSecurityHeaders(res: NextResponse): NextResponse {
  res.headers.set('X-Content-Type-Options',  'nosniff')
  res.headers.set('X-Frame-Options',          'DENY')
  res.headers.set('X-XSS-Protection',         '1; mode=block')
  res.headers.set('Referrer-Policy',          'strict-origin-when-cross-origin')
  res.headers.set('Permissions-Policy',       'camera=(), microphone=(), geolocation=()')
  if (process.env.NODE_ENV === 'production') {
    res.headers.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload')
  }
  return res
}

// ── CORS headers for cross-origin API consumers (client apps) ────────────────
function corsHeaders(origin: string | null): Record<string, string> {
  return {
    'Access-Control-Allow-Origin':      origin || '*',
    'Access-Control-Allow-Methods':     'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers':     'Content-Type, Authorization',
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Max-Age':           '86400',
    'Vary':                             'Origin',
  }
}

// ── Redirect to /login, optionally carrying intended destination ──────────────
function redirectLogin(req: NextRequest, clearCookies = false): NextResponse {
  const url  = new URL(ROUTE.LOGIN, req.url)
  const dest = req.nextUrl.pathname + req.nextUrl.search
  if (dest !== ROUTE.LOGIN) url.searchParams.set('next', dest)
  const res = NextResponse.redirect(url)
  if (clearCookies) {
    res.cookies.delete(TOKEN.ACCESS_COOKIE)
    res.cookies.delete(TOKEN.REFRESH_COOKIE)
  }
  return withSecurityHeaders(res)
}

function apiError(message: string, code: string, status: number): NextResponse {
  return NextResponse.json({ success: false, error: message, code }, { status })
}

// ── Main ──────────────────────────────────────────────────────────────────────
export async function middleware(req: NextRequest): Promise<NextResponse> {
  const { pathname } = req.nextUrl
  const origin       = req.headers.get('origin')

  // 1. Block dangerous URL patterns
  if (!isUrlSafe(pathname)) {
    return apiError('Invalid request path', 'INVALID_PATH', 400)
  }
  if (req.url.length > 2048) {
    return apiError('URI too long', 'URI_TOO_LONG', 414)
  }

  // 2. CORS preflight
  if (req.method === 'OPTIONS' && ROUTE.CORS_ENABLED.some(p => pathname.startsWith(p))) {
    return withSecurityHeaders(new NextResponse(null, { status: 204, headers: corsHeaders(origin) }))
  }

  // 3. Public routes — no auth required
  if (ROUTE.PUBLIC.some(p => pathname.startsWith(p))) {
    const res = NextResponse.next()
    if (ROUTE.CORS_ENABLED.some(p => pathname.startsWith(p))) {
      Object.entries(corsHeaders(origin)).forEach(([k, v]) => res.headers.set(k, v))
    }
    return withSecurityHeaders(res)
  }

  // 4. Extract access token (cookie preferred, Bearer fallback for API clients)
  const token =
    req.cookies.get(TOKEN.ACCESS_COOKIE)?.value ||
    req.headers.get('authorization')?.replace(/^Bearer /, '') ||
    null

  if (!token) {
    return pathname.startsWith('/api/')
      ? apiError('Authentication required', 'NO_TOKEN', 401)
      : redirectLogin(req)
  }

  const payload = await verifyAccessToken(token)
  if (!payload) {
    return pathname.startsWith('/api/')
      ? apiError('Token is invalid or expired', 'INVALID_TOKEN', 401)
      : redirectLogin(req, true)
  }

  // 5. Admin-only route enforcement
  if (ROUTE.ADMIN.some(p => pathname.startsWith(p)) && !payload.isSsoAdmin) {
    return pathname.startsWith('/api/')
      ? apiError('SSO administrator access required', 'FORBIDDEN', 403)
      : NextResponse.redirect(new URL(ROUTE.DASHBOARD, req.url))
  }

  // 6. Inject verified user context — route handlers trust these headers
  const headers = new Headers(req.headers)
  headers.set('x-user-id',       payload.sub)
  headers.set('x-user-email',    payload.email)
  headers.set('x-user-username', payload.username)
  headers.set('x-user-admin',    String(payload.isSsoAdmin))
  headers.set('x-session-id',    payload.sessionId || '')
  headers.set('x-token-fp',      payload.fingerprint || '')

  return withSecurityHeaders(NextResponse.next({ request: { headers } }))
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:png|jpg|jpeg|svg|ico|webp|gif|woff2?|ttf|otf|eot)$).*)',
  ],
}
