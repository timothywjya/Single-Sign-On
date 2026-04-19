// src/app/api/oauth/userinfo/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { apiHandler, apiSuccess } from '@/lib/errors/apiHandler'
import { AppError } from '@/lib/errors/AppError'
import { verifyAccessToken } from '@/lib/token'
import { UserRepository } from '@/lib/repositories/UserRepository'
import { checkRateLimit, getClientIp } from '@/lib/guards/security'
import { SECURITY, TOKEN } from '@/lib/constants'

async function handler(req: NextRequest) {
  const ip = getClientIp(req)
  checkRateLimit(`userinfo:${ip}`, SECURITY.RATE_LIMIT.API)

  const token =
    req.headers.get('authorization')?.replace(/^Bearer /, '') ||
    req.cookies.get(TOKEN.ACCESS_COOKIE)?.value

  if (!token) {
    return NextResponse.json(
      { error: 'unauthorized' },
      // RFC 6750 §3.1: WWW-Authenticate header required on 401
      { status: 401, headers: { 'WWW-Authenticate': 'Bearer realm="SSO"' } },
    )
  }

  const payload = await verifyAccessToken(token)
  if (!payload) throw AppError.invalidToken()

  const user = await UserRepository.findByIdWithRoles(payload.sub)
  if (!user) throw AppError.notFound('User')

  return apiSuccess({
    sub:       user.id,
    name:      user.fullName,
    email:     user.email,
    username:  user.username,
    picture:   user.avatar ?? null,
    sso_admin: user.isSsoAdmin,
    app_roles: user.appRoles.map(r => ({
      app_id:      r.appId,
      app_name:    r.appName,
      app_slug:    r.appSlug,
      role:        r.roleName,
      role_label:  r.roleLabel,
      permissions: r.permissions,
    })),
  })
}

export const GET  = apiHandler(handler)
export const POST = apiHandler(handler)
