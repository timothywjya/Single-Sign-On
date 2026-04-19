// src/app/api/auth/refresh/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { apiHandler } from '@/lib/errors/apiHandler'
import { AppError } from '@/lib/errors/AppError'
import { TOKEN } from '@/lib/constants'
import { limitTokenRefresh } from '@/lib/security/rateLimiter'
import { AuthService } from '@/lib/services/AuthService'

export const POST = apiHandler(async (req: NextRequest) => {
  limitTokenRefresh(req)

  const refreshToken = req.cookies.get(TOKEN.REFRESH_COOKIE)?.value
  if (!refreshToken) throw AppError.unauthorized('No refresh token provided')

  const tokens = await AuthService.refreshTokens(refreshToken, req)

  const response = NextResponse.json({
    success: true,
    data: { expiresIn: tokens.expiresIn },
  })

  response.cookies.set(TOKEN.ACCESS_COOKIE, tokens.accessToken, {
    httpOnly: true,
    secure:   process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge:   tokens.expiresIn,
    path:     '/',
  })

  response.cookies.set(TOKEN.REFRESH_COOKIE, tokens.refreshToken, {
    httpOnly: true,
    secure:   process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge:   TOKEN.REFRESH_EXPIRY,
    path:     TOKEN.COOKIE_PATH_REFRESH,
  })

  return response
})
