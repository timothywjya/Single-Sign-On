// example-client-app/src/app/auth/callback/route.ts
/**
 * OAuth2 callback handler.
 * SSO redirects here after user logs in: /auth/callback?code=...&state=...
 */
import { NextRequest, NextResponse } from 'next/server'
import { SSOClient } from '@/lib/sso-client'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const code  = searchParams.get('code')
  const state = searchParams.get('state')
  const error = searchParams.get('error')

  // Handle user denial
  if (error) {
    const desc = searchParams.get('error_description') || error
    return NextResponse.redirect(`${process.env.APP_URL}/?error=${encodeURIComponent(desc)}`)
  }

  if (!code) {
    return NextResponse.redirect(`${process.env.APP_URL}/?error=missing_code`)
  }

  // Verify state to prevent CSRF
  const savedState    = req.cookies.get('oauth_state')?.value
  const codeVerifier  = req.cookies.get('pkce_verifier')?.value

  if (!savedState || savedState !== state) {
    return NextResponse.redirect(`${process.env.APP_URL}/?error=invalid_state`)
  }

  try {
    const sso = new SSOClient({
      issuer:       process.env.SSO_ISSUER!,
      clientId:     process.env.SSO_CLIENT_ID!,
      clientSecret: process.env.SSO_CLIENT_SECRET,
      redirectUri:  `${process.env.APP_URL}/auth/callback`,
    })

    await sso.discover()

    // Exchange authorization code for tokens
    const tokens = await sso.exchangeCode(code, codeVerifier)

    // Get full user info including app-specific role
    const user = await sso.getUserInfo(tokens.access_token)

    // Store session: access token + refresh token in httpOnly cookies
    // In production, consider encrypting or using a database session
    const response = NextResponse.redirect(`${process.env.APP_URL}/dashboard`)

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

    // Store basic user info in a non-httpOnly cookie for client-side display
    response.cookies.set('app_user', JSON.stringify({
      id:          user.sub,
      name:        user.name,
      email:       user.email,
      username:    user.username,
      picture:     user.picture,
      role:        user.role,
      role_label:  user.role_label,
      permissions: user.permissions,
    }), {
      httpOnly: false,  // readable by JS for UI
      secure:   process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge:   tokens.expires_in,
      path:     '/',
    })

    // Clear PKCE cookies
    response.cookies.delete('pkce_verifier')
    response.cookies.delete('oauth_state')

    return response

  } catch (err) {
    console.error('OAuth callback error:', err)
    return NextResponse.redirect(`${process.env.APP_URL}/?error=auth_failed`)
  }
}
