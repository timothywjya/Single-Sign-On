// src/lib/guards/routeGuards.ts
/**
 * Route Guards
 *
 * Composable guards for use inside route handlers (not middleware).
 * These run AFTER middleware has already verified the token —
 * they provide fine-grained access control at the business logic layer.
 *
 * Usage:
 *   export const GET = apiHandler(async (req) => {
 *     const user = await requireAuth(req)
 *     await requireAdmin(user)
 *     // ...
 *   })
 */
import { NextRequest } from 'next/server'
import { AppError } from '@/lib/errors/AppError'
import { verifyAccessToken } from '@/lib/token'
import { prisma } from '@/lib/prisma'
import type { JwtPayload } from '@/types'

// ─── Extract & verify current user from request ───────────────────────────────
export async function requireAuth(req: NextRequest): Promise<JwtPayload> {
  // Middleware injects x-user-id if token was valid
  const userId = req.headers.get('x-user-id')
  if (!userId) throw AppError.unauthorized()

  // Double-check: re-read token to get full payload with fresh validation
  const cookieToken  = req.cookies.get('sso_access_token')?.value
  const bearerToken  = req.headers.get('authorization')?.replace('Bearer ', '')
  const token        = cookieToken || bearerToken

  if (!token) throw AppError.unauthorized()

  const payload = await verifyAccessToken(token)
  if (!payload) throw AppError.invalidToken()

  // Ensure the payload matches what middleware injected (double validation)
  if (payload.sub !== userId) throw AppError.invalidToken('Token subject mismatch')

  return payload
}

// ─── Assert the current user is an SSO admin ─────────────────────────────────
export function requireAdmin(payload: JwtPayload): void {
  if (!payload.isSsoAdmin) {
    throw AppError.forbidden('SSO administrator access required')
  }
}

// ─── Assert the user has a specific permission in a given app ─────────────────
export async function requireAppPermission(
  userId:     string,
  appId:      string,
  permission: string,
): Promise<void> {
  const userAppRole = await prisma.userAppRole.findUnique({
    where:   { userId_appId: { userId, appId } },
    include: { role: { select: { permissions: true } } },
  })

  const hasPermission =
    userAppRole?.role.permissions.includes(permission) ||
    userAppRole?.role.permissions.includes('*')

  if (!hasPermission) {
    throw new AppError(
      'INSUFFICIENT_PERMISSION' as any,
      `Permission "${permission}" required`,
      403,
    )
  }
}

// ─── Assert resource belongs to user (prevents IDOR attacks) ──────────────────
export function requireOwnership(resourceUserId: string, currentUserId: string, isAdmin: boolean): void {
  if (!isAdmin && resourceUserId !== currentUserId) {
    // Don't reveal that the resource exists — return 404
    throw AppError.notFound('Resource')
  }
}

// ─── Assert user account is fully active ─────────────────────────────────────
export async function requireActiveUser(userId: string) {
  const user = await prisma.user.findUnique({
    where:  { id: userId },
    select: { isActive: true, approvalStatus: true },
  })

  if (!user)                               throw AppError.notFound('User')
  if (user.approvalStatus === 'PENDING')   throw AppError.accountPending()
  if (user.approvalStatus === 'REJECTED')  throw AppError.accountRejected()
  if (!user.isActive)                      throw AppError.accountInactive()

  return user
}

// ─── Validate and load application by clientId ───────────────────────────────
export async function requireValidApp(clientId: string) {
  const app = await prisma.application.findUnique({ where: { clientId } })

  if (!app)         throw AppError.invalidClient('Unknown client_id')
  if (!app.isActive) throw AppError.invalidClient('Client is not active')

  return app
}

// ─── Validate clientSecret against stored hash ───────────────────────────────
export async function verifyClientSecret(
  rawSecret:    string,
  hashedSecret: string,
): Promise<void> {
  const bcrypt = await import('bcryptjs')
  const valid  = await bcrypt.compare(rawSecret, hashedSecret)
  if (!valid) throw AppError.invalidClient('Invalid client_secret')
}
