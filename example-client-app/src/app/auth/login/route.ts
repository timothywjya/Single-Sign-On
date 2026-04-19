// example-client-app/src/app/auth/login/route.ts
/**
 * Initiates SSO OAuth2 login flow with PKCE.
 * Visit /auth/login to be redirected to SSO.
 */
import { NextRequest, NextResponse } from 'next/server'
import { SSOClient } from '@/lib/sso-client'

export async function GET(req: NextRequest) {
  const sso = new SSOClient({
    issuer:      process.env.SSO_ISSUER!,
    clientId:    process.env.SSO_CLIENT_ID!,
    redirectUri: `${process.env.APP_URL}/auth/callback`,
    scopes:      ['openid', 'profile', 'email', 'roles'],
  })

  await sso.discover()

  // Generate PKCE + state
  const { codeVerifier, codeChallenge } = await SSOClient.generatePKCE()
  const state = SSOClient.generateState()

  // Build authorization URL
  const authUrl = sso.buildAuthorizationUrl({
    state,
    codeChallenge,
    codeChallengeMethod: 'S256',
  })

  // Store code_verifier and state in short-lived cookies
  const response = NextResponse.redirect(authUrl)
  response.cookies.set('pkce_verifier', codeVerifier, {
    httpOnly: true,
    secure:   process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge:   600, // 10 minutes — auth code expires in 10 min
    path:     '/',
  })
  response.cookies.set('oauth_state', state, {
    httpOnly: true,
    secure:   process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge:   600,
    path:     '/',
  })

  return response
}
