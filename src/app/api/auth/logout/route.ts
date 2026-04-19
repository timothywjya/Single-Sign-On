// src/app/api/auth/logout/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { apiHandler } from '@/lib/errors/apiHandler'
import { TOKEN } from '@/lib/constants'
import { verifyAccessToken } from '@/lib/token'
import { AuthService } from '@/lib/services/AuthService'

export const POST = apiHandler(async (req: NextRequest) => {
  const token      = req.cookies.get(TOKEN.ACCESS_COOKIE)?.value
  let sessionId: string | undefined

  try {
    const body = await req.json()
    sessionId  = typeof body.sessionId === 'string' ? body.sessionId : undefined
  } catch { /* body may be empty */ }

  if (token) {
    const payload = await verifyAccessToken(token)
    if (payload) {
      await AuthService.logout(payload.sub, sessionId ?? payload.sessionId)
    }
  }

  const response = NextResponse.json({ success: true, message: 'Signed out successfully' })
  response.cookies.delete(TOKEN.ACCESS_COOKIE)
  response.cookies.delete(TOKEN.REFRESH_COOKIE)
  return response
})
