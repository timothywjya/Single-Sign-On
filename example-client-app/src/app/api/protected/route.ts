// example-client-app/src/app/api/protected/route.ts
/**
 * Example protected API endpoint.
 * Uses the withSSOAuth wrapper to validate SSO tokens server-side.
 * 
 * Test with:
 *   curl -H "Authorization: Bearer <access_token>" http://localhost:3001/api/protected
 *   curl -H "Authorization: Bearer <access_token>" http://localhost:3001/api/protected/admin
 */
import { NextRequest, NextResponse } from 'next/server'
import { withSSOAuth, requirePermission, hasPermission } from '@/lib/sso-server-auth'

// ── Any authenticated user ────────────────────────────────────────────────────
export const GET = withSSOAuth(async (req, ctx, user) => {
  return NextResponse.json({
    message: 'You are authenticated!',
    user: {
      id:          user.sub,
      name:        user.name,
      role:        user.role,
      permissions: user.permissions,
    },
    canDelete: hasPermission(user, 'delete'),
    canManage: hasPermission(user, 'manage'),
  })
})

// ── Requires 'write' permission ───────────────────────────────────────────────
export const POST = withSSOAuth(
  async (req: Request, ctx: unknown, user) => {
    const body = await (req as NextRequest).json()
    // ... create resource
    return NextResponse.json({
      created:    true,
      created_by: user.name,
      role:       user.role,
    }, { status: 201 })
  },
  { requiredPermissions: ['write'] }
)

// ── Requires 'delete' permission ──────────────────────────────────────────────
export const DELETE = withSSOAuth(
  async (req: Request, ctx: unknown, user) => {
    requirePermission(user, 'delete')
    return NextResponse.json({ deleted: true, by: user.name })
  },
  { requiredPermissions: ['delete'] }
)
