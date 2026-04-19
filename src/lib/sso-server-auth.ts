/**
 * sso-server-auth.ts
 * 
 * Drop this file into any Node.js / Next.js backend to validate SSO tokens.
 * Zero dependencies beyond Node's built-in crypto and fetch.
 * 
 * Usage (Next.js App Router):
 * 
 *   import { withSSOAuth, requirePermission } from '@/lib/sso-server-auth'
 * 
 *   export const GET = withSSOAuth(async (req, ctx, user) => {
 *     requirePermission(user, 'read')
 *     return NextResponse.json({ data: 'protected' })
 *   })
 */

export interface SSOTokenClaims {
  sub:          string
  email:        string
  username:     string
  name:         string
  role?:        string
  role_label?:  string
  permissions?: string[]
  app_id?:      string
  app_slug?:    string
  sso_admin?:   boolean
  exp:          number
  iat:          number
  iss:          string
}

export class SSOAuthError extends Error {
  constructor(public code: string, message: string, public status = 401) {
    super(message)
    this.name = 'SSOAuthError'
  }
}

// ─── Introspect token via SSO server ──────────────────────────────────────────
export async function introspectToken(
  token:        string,
  ssoIssuer:    string,
  clientId:     string,
  clientSecret: string
): Promise<SSOTokenClaims> {
  const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString('base64')

  const res = await fetch(`${ssoIssuer}/api/oauth/introspect`, {
    method: 'POST',
    headers: {
      'Content-Type':  'application/x-www-form-urlencoded',
      'Authorization': `Basic ${credentials}`,
    },
    body: new URLSearchParams({ token }).toString(),
  })

  if (!res.ok) throw new SSOAuthError('INTROSPECT_FAILED', 'Introspection request failed', 500)

  const result = await res.json()
  if (!result.active) throw new SSOAuthError('TOKEN_INACTIVE', 'Token is inactive or expired')

  return result as SSOTokenClaims
}

// ─── Extract Bearer token from request ────────────────────────────────────────
export function extractBearerToken(req: Request): string | null {
  const auth = req.headers.get('authorization')
  if (auth?.startsWith('Bearer ')) return auth.slice(7)
  return null
}

// ─── Permission checker ───────────────────────────────────────────────────────
export function hasPermission(user: SSOTokenClaims, permission: string): boolean {
  if (user.sso_admin) return true
  if (!user.permissions) return false
  return user.permissions.includes(permission) || user.permissions.includes('*')
}

export function requirePermission(user: SSOTokenClaims, permission: string): void {
  if (!hasPermission(user, permission)) {
    throw new SSOAuthError(
      'INSUFFICIENT_PERMISSIONS',
      `Permission "${permission}" required. User has: ${user.permissions?.join(', ') || 'none'}`,
      403
    )
  }
}

export function requireRole(user: SSOTokenClaims, ...roles: string[]): void {
  if (user.sso_admin) return
  if (!user.role || !roles.includes(user.role)) {
    throw new SSOAuthError(
      'INSUFFICIENT_ROLE',
      `One of roles [${roles.join(', ')}] required. User has: ${user.role || 'none'}`,
      403
    )
  }
}

// ─── Next.js App Router middleware wrapper ────────────────────────────────────
type RouteHandler<T = unknown> = (
  req: Request,
  ctx: T,
  user: SSOTokenClaims
) => Response | Promise<Response>

export function withSSOAuth<T = unknown>(
  handler:      RouteHandler<T>,
  options?: {
    ssoIssuer?:    string
    clientId?:     string
    clientSecret?: string
    requiredPermissions?: string[]
    requiredRoles?: string[]
  }
): (req: Request, ctx: T) => Promise<Response> {
  return async (req: Request, ctx: T) => {
    const ssoIssuer    = options?.ssoIssuer    || process.env.SSO_ISSUER    || ''
    const clientId     = options?.clientId     || process.env.SSO_CLIENT_ID || ''
    const clientSecret = options?.clientSecret || process.env.SSO_CLIENT_SECRET || ''

    if (!ssoIssuer || !clientId || !clientSecret) {
      return Response.json(
        { error: 'SSO not configured — set SSO_ISSUER, SSO_CLIENT_ID, SSO_CLIENT_SECRET' },
        { status: 500 }
      )
    }

    const token = extractBearerToken(req)
    if (!token) {
      return Response.json(
        { error: 'Authorization header required', code: 'NO_TOKEN' },
        { status: 401, headers: { 'WWW-Authenticate': `Bearer realm="${ssoIssuer}"` } }
      )
    }

    try {
      const user = await introspectToken(token, ssoIssuer, clientId, clientSecret)

      if (options?.requiredPermissions) {
        for (const perm of options.requiredPermissions) requirePermission(user, perm)
      }
      if (options?.requiredRoles) {
        requireRole(user, ...options.requiredRoles)
      }

      return handler(req, ctx, user)
    } catch (err) {
      if (err instanceof SSOAuthError) {
        return Response.json(
          { error: err.message, code: err.code },
          { status: err.status }
        )
      }
      console.error('SSO auth error:', err)
      return Response.json({ error: 'Authentication failed' }, { status: 500 })
    }
  }
}

/*
 * ─── USAGE EXAMPLES ─────────────────────────────────────────────────────────
 *
 * // .env.local in your client app:
 * SSO_ISSUER=https://your-sso.com
 * SSO_CLIENT_ID=your-client-id
 * SSO_CLIENT_SECRET=your-client-secret
 *
 * // Protected GET route — any authenticated user
 * export const GET = withSSOAuth(async (req, ctx, user) => {
 *   return Response.json({ user })
 * })
 *
 * // Route requiring specific permission
 * export const DELETE = withSSOAuth(
 *   async (req, ctx, user) => {
 *     // ... delete logic
 *     return Response.json({ deleted: true })
 *   },
 *   { requiredPermissions: ['delete'] }
 * )
 *
 * // Route requiring specific role
 * export const POST = withSSOAuth(
 *   async (req, ctx, user) => {
 *     // Only managers can POST
 *     return Response.json({ created: true })
 *   },
 *   { requiredRoles: ['manager', 'admin'] }
 * )
 *
 * // Manual usage
 * export async function GET(req: Request) {
 *   const token = extractBearerToken(req)
 *   if (!token) return Response.json({ error: 'Unauthorized' }, { status: 401 })
 *
 *   const user = await introspectToken(token, process.env.SSO_ISSUER!, ...)
 *   if (hasPermission(user, 'export')) {
 *     // ...
 *   }
 * }
 */
