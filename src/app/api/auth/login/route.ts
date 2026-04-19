// src/app/api/auth/login/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { apiHandler } from '@/lib/errors/apiHandler'
import { parseBody, loginSchema } from '@/lib/validation/schemas'
import { limitLogin } from '@/lib/security/rateLimiter'
import { TOKEN } from '@/lib/constants'
import { AuthService } from '@/lib/services/AuthService'

export const POST = apiHandler(async (req: NextRequest) => {
  const data = parseBody(loginSchema, await req.json())

  // Dual-key rate limiting: by IP and by credential
  limitLogin(req, data.credential)

  const result = await AuthService.login(data, req)

  const response = NextResponse.json({
    success: true,
    data: {
      user: {
        id:         result.user!.id,
        username:   result.user!.username,
        email:      result.user!.email,
        fullName:   result.user!.fullName,
        isSsoAdmin: result.user!.isSsoAdmin,
      },
      expiresIn: result.tokens.expiresIn,
    },
  })

  // Access token: httpOnly cookie — inaccessible to JavaScript
  response.cookies.set(TOKEN.ACCESS_COOKIE, result.tokens.accessToken, {
    httpOnly: true,
    secure:   process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge:   result.tokens.expiresIn,
    path:     '/',
  })

  // Refresh token: httpOnly, restricted to the refresh endpoint path only
  response.cookies.set(TOKEN.REFRESH_COOKIE, result.tokens.refreshToken, {
    httpOnly: true,
    secure:   process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge:   TOKEN.REFRESH_EXPIRY,
    path:     TOKEN.COOKIE_PATH_REFRESH,
  })

  return response
})
