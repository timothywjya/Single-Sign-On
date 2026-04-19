// example-client-app/src/app/auth/refresh/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { SSOClient } from '@/lib/sso-client'

export async function POST(req: NextRequest) {
  const refreshToken = req.cookies.get('app_refresh_token')?.value
  if (!refreshToken) {
    return NextResponse.json({ error: 'No refresh token' }, { status: 401 })
  }

  try {
    const sso = new SSOClient({
      issuer:       process.env.SSO_ISSUER!,
      clientId:     process.env.SSO_CLIENT_ID!,
      clientSecret: process.env.SSO_CLIENT_SECRET,
      redirectUri:  `${process.env.APP_URL}/auth/callback`,
    })

    const tokens = await sso.refreshToken(refreshToken)

    const response = NextResponse.json({ ok: true, expiresIn: tokens.expires_in })

    response.cookies.set('app_access_token', tokens.access_token, {
      httpOnly: true,
      secure:   process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge:   tokens.expires_in,
      path:     '/',
    })

    if (tokens.refresh_token) {
      response.cookies.set('app_refresh_token', tokens.refresh_token, {
        httpOnly: true,
        secure:   process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge:   7 * 24 * 60 * 60,
        path:     '/auth/refresh',
      })
    }

    return response
  } catch {
    const response = NextResponse.json({ error: 'Refresh failed' }, { status: 401 })
    response.cookies.delete('app_access_token')
    response.cookies.delete('app_refresh_token')
    return response
  }
}

// ─── LOGOUT ───────────────────────────────────────────────────────────────────
// example-client-app/src/app/auth/logout/route.ts
// (include as separate file — shown inline for brevity)
export async function GET_LOGOUT(req: NextRequest) {
  const refreshToken = req.cookies.get('app_refresh_token')?.value

  // Revoke token at SSO server
  if (refreshToken) {
    const sso = new SSOClient({
      issuer:       process.env.SSO_ISSUER!,
      clientId:     process.env.SSO_CLIENT_ID!,
      clientSecret: process.env.SSO_CLIENT_SECRET,
      redirectUri:  `${process.env.APP_URL}/auth/callback`,
    })
    await sso.revokeToken(refreshToken).catch(() => {})
  }

  const response = NextResponse.redirect(`${process.env.APP_URL}/`)
  response.cookies.delete('app_access_token')
  response.cookies.delete('app_refresh_token')
  response.cookies.delete('app_user')
  return response
}
