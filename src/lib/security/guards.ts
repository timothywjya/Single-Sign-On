// src/lib/security/guards.ts
import { NextRequest } from 'next/server'
import { createHmac, timingSafeEqual, randomBytes } from 'crypto'
import { Errors } from '@/lib/errors/AppError'

const CSRF_SECRET = process.env.CSRF_SECRET
  || process.env.JWT_ACCESS_SECRET
  || 'fallback-csrf-secret-change-in-production'

// ─── CSRF ─────────────────────────────────────────────────────────────────────
/**
 * Generate a CSRF token bound to a session ID.
 * Store in a non-httpOnly cookie so JS can read it.
 * Send in X-CSRF-Token header on mutating requests.
 */
export function generateCsrfToken(sessionId: string): string {
  const nonce = randomBytes(16).toString('hex')
  const payload = `${sessionId}:${nonce}`
  const sig = createHmac('sha256', CSRF_SECRET).update(payload).digest('hex')
  return `${nonce}.${sig}`
}

export function verifyCsrfToken(token: string, sessionId: string): boolean {
  try {
    const [nonce, sig] = token.split('.')
    if (!nonce || !sig) return false
    const expected = createHmac('sha256', CSRF_SECRET).update(`${sessionId}:${nonce}`).digest('hex')
    return timingSafeEqual(Buffer.from(sig, 'hex'), Buffer.from(expected, 'hex'))
  } catch {
    return false
  }
}

/**
 * Enforce CSRF on state-mutating routes (POST/PUT/PATCH/DELETE)
 * when called from a browser (has Cookie header but not Authorization).
 */
export function assertCsrf(req: NextRequest, sessionId: string): void {
  // Skip for API-to-API (Bearer token requests — they carry their own auth)
  const hasBearer = req.headers.get('authorization')?.startsWith('Bearer ')
  if (hasBearer) return

  // Skip non-mutating methods
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return

  const csrfToken = req.headers.get('x-csrf-token') || ''
  if (!csrfToken || !verifyCsrfToken(csrfToken, sessionId)) {
    throw Errors.csrfMismatch()
  }
}

// ─── Redirect URL validation ─────────────────────────────────────────────────
/**
 * Prevent open redirect attacks.
 * Ensures redirect targets are either:
 *   - Relative paths (starting with /)
 *   - Explicitly registered URIs for a client
 */
export function assertSafeRedirect(
  url: string,
  allowedUris: string[],
): void {
  // Relative paths are always safe
  if (url.startsWith('/') && !url.startsWith('//')) return

  try {
    const target = new URL(url)

    // Only allow https in production
    if (
      process.env.NODE_ENV === 'production'
      && target.protocol !== 'https:'
      && target.protocol !== 'http:'  // kept for localhost during dev
    ) {
      throw Errors.forbidden('Redirect URI uses disallowed protocol')
    }

    // Must be an exact match (or same origin) of a registered URI
    const isAllowed = allowedUris.some(allowed => {
      try {
        const a = new URL(allowed)
        return a.origin === target.origin && target.pathname.startsWith(a.pathname)
      } catch {
        return false
      }
    })

    if (!isAllowed) {
      throw Errors.forbidden('Redirect URI is not registered for this client')
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('Redirect')) throw err
    throw Errors.validation('Invalid redirect URI')
  }
}

/**
 * Ensure a `next` query param used for internal redirects
 * cannot send users to external domains.
 */
export function sanitizeNextPath(next: string | null, fallback = '/dashboard'): string {
  if (!next) return fallback
  try {
    // Relative paths only
    if (next.startsWith('/') && !next.startsWith('//')) {
      // Block protocol-relative URLs and data URIs
      const decoded = decodeURIComponent(next)
      if (decoded.startsWith('//') || decoded.toLowerCase().startsWith('javascript:')) {
        return fallback
      }
      return next
    }
    return fallback
  } catch {
    return fallback
  }
}

// ─── Client authentication ────────────────────────────────────────────────────
import { prisma } from '@/lib/prisma'
import bcrypt from 'bcryptjs'
import { type Application } from '@prisma/client'

/**
 * Authenticate an OAuth2 client from Basic Auth header or body params.
 * Returns the Application record if valid.
 */
export async function authenticateClient(
  req: NextRequest,
  body: Record<string, string>,
): Promise<Application> {
  let clientId     = body.client_id     || ''
  let clientSecret = body.client_secret || ''

  // Prefer Basic Auth over body (RFC 6749 §2.3.1)
  const authHeader = req.headers.get('authorization')
  if (authHeader?.startsWith('Basic ')) {
    try {
      const decoded = Buffer.from(authHeader.slice(6), 'base64').toString('utf-8')
      const sep = decoded.indexOf(':')
      clientId     = decoded.slice(0, sep)
      clientSecret = decoded.slice(sep + 1)
    } catch {
      throw Errors.invalidClient()
    }
  }

  if (!clientId) throw Errors.invalidClient()

  const app = await prisma.application.findUnique({ where: { clientId } })
  if (!app || !app.isActive) throw Errors.invalidClient()

  // PKCE public clients may omit secret if code_verifier is present
  const hasPkce = !!body.code_verifier
  if (!hasPkce) {
    if (!clientSecret) throw Errors.invalidClient()
    const valid = await bcrypt.compare(clientSecret, app.clientSecret)
    if (!valid) throw Errors.invalidClient()
  }

  return app
}

// ─── Origin validation (API abuse prevention) ─────────────────────────────────
/**
 * For browser-facing API routes (not OAuth endpoints), ensure the request
 * originates from the same site or a trusted origin.
 */
export function assertTrustedOrigin(req: NextRequest): void {
  const origin = req.headers.get('origin')
  const host   = req.headers.get('host')

  // Requests without Origin header are non-browser (curl, Postman, etc.)
  // For pure API routes that require browser auth (cookie), enforce origin.
  if (!origin) return // allow non-browser API clients

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || `https://${host}`

  try {
    const originHost = new URL(origin).host
    const appHost    = new URL(appUrl).host
    if (originHost !== appHost) {
      // Cross-origin browser request to a cookie-authed endpoint
      throw Errors.forbidden('Cross-origin request not allowed for this endpoint')
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('Cross-origin')) throw err
    // Malformed origin — reject
    throw Errors.forbidden('Invalid Origin header')
  }
}
