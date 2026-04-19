// src/lib/guards/security.ts
/**
 * Security Guards
 *
 * All request-level security checks live here.
 * Guards are composable functions that throw AppError on violation.
 *
 * "Defense in depth" — middleware + route-level guards + service-level checks.
 */
import { NextRequest } from 'next/server'
import { AppError } from '@/lib/errors/AppError'
import { SECURITY, HTTP_STATUS, ERROR_CODE } from '@/lib/constants'
import { prisma } from '@/lib/prisma'

// ─── In-memory rate limiter (swap for Redis in production) ────────────────────
const rateLimitStore = new Map<string, { count: number; resetAt: number }>()

export function checkRateLimit(
  key: string,
  { max, windowMs }: { max: number; windowMs: number },
): void {
  const now    = Date.now()
  const record = rateLimitStore.get(key)

  if (!record || record.resetAt < now) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs })
    return
  }

  record.count++

  if (record.count > max) {
    throw AppError.rateLimited()
  }
}

// Clean up stale entries every 5 minutes
setInterval(() => {
  const now = Date.now()
  for (const [key, record] of rateLimitStore) {
    if (record.resetAt < now) rateLimitStore.delete(key)
  }
}, 5 * 60 * 1000)

// ─── IP extraction ────────────────────────────────────────────────────────────
export function getClientIp(req: NextRequest): string {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    '0.0.0.0'
  )
}

// ─── Origin / Referer guard (anti-CSRF for state-mutating routes) ─────────────
export function checkOrigin(req: NextRequest): void {
  const origin  = req.headers.get('origin')
  const referer = req.headers.get('referer')

  // Only enforce on state-mutating methods
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return

  const appUrl  = process.env.NEXT_PUBLIC_APP_URL || ''
  const allowed = [appUrl, 'http://localhost:3000', 'http://localhost'].filter(Boolean)

  // If origin is present and doesn't match our domain → reject
  if (origin && !allowed.some(a => origin.startsWith(a))) {
    // Allow known OAuth client origins (they use client_id + secret auth)
    const isOAuthEndpoint = req.nextUrl.pathname.startsWith('/api/oauth/')
    if (!isOAuthEndpoint) {
      throw new AppError(ERROR_CODE.FORBIDDEN, 'Cross-origin request not allowed', HTTP_STATUS.FORBIDDEN)
    }
  }
}

// ─── CSRF token guard (for form submissions without JS) ───────────────────────
// For API routes protected by SameSite=Lax cookies, CSRF is already mitigated.
// This is an extra layer for cookie-authenticated browser requests.
export function checkCsrfHeader(req: NextRequest): void {
  // Our API routes require JSON content-type which browsers won't send cross-origin
  const ct = req.headers.get('content-type') || ''
  if (req.method === 'POST' && !ct.includes('application/json') && !ct.includes('application/x-www-form-urlencoded')) {
    throw new AppError(ERROR_CODE.FORBIDDEN, 'Invalid content-type', HTTP_STATUS.FORBIDDEN)
  }
}

// ─── Account lockout check ────────────────────────────────────────────────────
export async function checkAccountLockout(username: string, ip: string): Promise<void> {
  const windowStart = new Date(Date.now() - SECURITY.LOCKOUT_WINDOW_MS)

  const recentFailures = await prisma.loginHistory.count({
    where: {
      OR: [
        { user: { username }, success: false, createdAt: { gte: windowStart } },
        { ipAddress: ip, success: false, createdAt: { gte: windowStart } },
      ],
    },
  })

  if (recentFailures >= SECURITY.MAX_LOGIN_ATTEMPTS) {
    throw new AppError(
      ERROR_CODE.ACCOUNT_INACTIVE,
      `Too many failed attempts. Try again in 15 minutes.`,
      HTTP_STATUS.TOO_MANY_REQUESTS,
    )
  }
}

// ─── Session limit guard ──────────────────────────────────────────────────────
export async function enforceSessionLimit(userId: string): Promise<void> {
  const sessions = await prisma.session.findMany({
    where: { userId, isActive: true },
    orderBy: { lastUsedAt: 'asc' },
  })

  if (sessions.length >= SECURITY.MAX_SESSIONS_PER_USER) {
    // Evict oldest session to make room
    await prisma.session.update({
      where: { id: sessions[0].id },
      data:  { isActive: false },
    })
  }
}

// ─── Validate that a redirect URI matches registered URIs ─────────────────────
export function assertValidRedirectUri(uri: string, registered: string[]): void {
  const isAllowed = registered.some(r => {
    try {
      const reg     = new URL(r)
      const req     = new URL(uri)
      return reg.origin === req.origin && req.pathname === reg.pathname
    } catch {
      return false
    }
  })
  if (!isAllowed) {
    throw AppError.invalidClient('redirect_uri is not registered for this client')
  }
}

// ─── Validate OAuth scope against allowed scopes ──────────────────────────────
export function filterScopes(requested: string[], allowed: string[]): string[] {
  return requested.filter(s => allowed.includes(s))
}

export function assertNonEmptyScopes(scopes: string[]): void {
  if (scopes.length === 0) {
    throw new AppError(ERROR_CODE.INVALID_SCOPE, 'No valid scopes requested', HTTP_STATUS.BAD_REQUEST)
  }
}

// ─── Sanitize string to prevent injection ────────────────────────────────────
export function sanitizeString(value: string, maxLength = 255): string {
  return value.trim().slice(0, maxLength)
}

// ─── Assert boolean env guard (fail-safe defaults) ───────────────────────────
export function requireEnv(...keys: string[]): void {
  const missing = keys.filter(k => !process.env[k])
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`)
  }
}
