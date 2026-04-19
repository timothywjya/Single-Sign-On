// src/lib/security/rateLimiter.ts
import { NextRequest } from 'next/server'
import { Errors } from '@/lib/errors/AppError'

interface RateLimitEntry {
  count:     number
  windowStart: number
  blockedUntil?: number
}

// In-memory store (replace with Redis in production for multi-instance)
const store = new Map<string, RateLimitEntry>()

// Cleanup old entries every 10 minutes to prevent memory leaks
setInterval(() => {
  const now = Date.now()
  for (const [key, entry] of store.entries()) {
    const expired = now - entry.windowStart > 60 * 60 * 1000 // 1 hour
    const unblocked = !entry.blockedUntil || entry.blockedUntil < now
    if (expired && unblocked) store.delete(key)
  }
}, 10 * 60 * 1000)

interface RateLimitConfig {
  /** Max requests per window */
  limit:         number
  /** Window duration in seconds */
  windowSeconds: number
  /** Block duration in seconds after limit exceeded */
  blockSeconds?: number
}

/**
 * Check rate limit for a given key.
 * Throws AppError with RATE_LIMITED code if exceeded.
 */
export function checkRateLimit(key: string, config: RateLimitConfig): void {
  const now = Date.now()
  const windowMs = config.windowSeconds * 1000
  const blockMs  = (config.blockSeconds ?? config.windowSeconds) * 1000

  let entry = store.get(key)

  // Check if currently blocked
  if (entry?.blockedUntil && entry.blockedUntil > now) {
    const retryAfter = Math.ceil((entry.blockedUntil - now) / 1000)
    throw Object.assign(
      Errors.rateLimited(`Too many requests. Please try again in ${retryAfter} seconds.`),
      { retryAfter },
    )
  }

  // Reset window if expired
  if (!entry || now - entry.windowStart > windowMs) {
    entry = { count: 1, windowStart: now }
    store.set(key, entry)
    return
  }

  entry.count++

  if (entry.count > config.limit) {
    entry.blockedUntil = now + blockMs
    throw Object.assign(
      Errors.rateLimited(`Too many requests. Please try again in ${config.blockSeconds ?? config.windowSeconds} seconds.`),
      { retryAfter: config.blockSeconds ?? config.windowSeconds },
    )
  }
}

// ─── Pre-configured limiters ─────────────────────────────────────────────────
/** Strict limiter for login — 5 attempts per 15 min, block 15 min */
export function limitLogin(req: NextRequest, credential: string): void {
  const ip = getClientIp(req)
  // Limit by IP
  checkRateLimit(`login:ip:${ip}`, { limit: 20, windowSeconds: 900, blockSeconds: 900 })
  // Limit by credential (catches distributed attacks)
  checkRateLimit(`login:cred:${credential.toLowerCase()}`, { limit: 10, windowSeconds: 900, blockSeconds: 1800 })
}

/** Limiter for registration — 3 per hour per IP */
export function limitRegister(req: NextRequest): void {
  const ip = getClientIp(req)
  checkRateLimit(`register:ip:${ip}`, { limit: 3, windowSeconds: 3600, blockSeconds: 3600 })
}

/** Limiter for token refresh — 60 per hour per IP */
export function limitTokenRefresh(req: NextRequest): void {
  const ip = getClientIp(req)
  checkRateLimit(`refresh:ip:${ip}`, { limit: 60, windowSeconds: 3600 })
}

/** Limiter for OAuth token endpoint — 100 per hour per client */
export function limitOAuthToken(clientId: string): void {
  checkRateLimit(`oauth:token:${clientId}`, { limit: 100, windowSeconds: 3600 })
}

/** Limiter for introspection — 200 per hour per client */
export function limitIntrospect(clientId: string): void {
  checkRateLimit(`oauth:introspect:${clientId}`, { limit: 200, windowSeconds: 3600 })
}

/** Limiter for password change — 5 per hour per user */
export function limitPasswordChange(userId: string): void {
  checkRateLimit(`pw-change:${userId}`, { limit: 5, windowSeconds: 3600, blockSeconds: 3600 })
}

/** Generic API limiter — 300 req/min per IP */
export function limitApi(req: NextRequest): void {
  const ip = getClientIp(req)
  checkRateLimit(`api:ip:${ip}`, { limit: 300, windowSeconds: 60 })
}

// ─── Helper ──────────────────────────────────────────────────────────────────
export function getClientIp(req: NextRequest): string {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    ?? req.headers.get('x-real-ip')
    ?? '0.0.0.0'
  )
}
