// src/app/api/oauth/authorize/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { apiHandler } from '@/lib/errors/apiHandler'
import { parseBody, oauthAuthorizeSchema, oauthConsentSchema } from '@/lib/validation/schemas'
import { AppError } from '@/lib/errors/AppError'
import { ApplicationRepository } from '@/lib/repositories/ApplicationRepository'
import { OAuthService } from '@/lib/services/OAuthService'
import { assertSafeRedirect } from '@/lib/security/guards'
import { verifyAccessToken } from '@/lib/token'
import { TOKEN, ROUTE } from '@/lib/constants'

// ── Helpers ───────────────────────────────────────────────────────────────────
function oauthErrorRedirect(redirectUri: string | null, error: string, description: string): NextResponse {
  if (redirectUri) {
    try {
      const url = new URL(redirectUri)
      url.searchParams.set('error', error)
      url.searchParams.set('error_description', description)
      return NextResponse.redirect(url)
    } catch {}
  }
  const err = new URL('/oauth/error', process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000')
  err.searchParams.set('error', error)
  err.searchParams.set('error_description', description)
  return NextResponse.redirect(err)
}

// ── GET: validate params → redirect to consent page or login ─────────────────
export const GET = apiHandler(async (req: NextRequest) => {
  const raw    = Object.fromEntries(new URL(req.url).searchParams)
  const params = oauthAuthorizeSchema.parse(raw)

  const app = await ApplicationRepository.findByClientId(params.client_id)
  if (!app?.isActive) {
    return oauthErrorRedirect(null, 'unauthorized_client', 'Unknown or inactive client')
  }

  // Validate redirect_uri before any redirect (prevents open redirect)
  try {
    assertSafeRedirect(params.redirect_uri, app.redirectUris)
  } catch {
    return oauthErrorRedirect(null, 'invalid_request', 'redirect_uri not registered for this client')
  }

  // PKCE: if method is S256, challenge must be provided
  if (params.code_challenge_method === 'S256' && !params.code_challenge) {
    return oauthErrorRedirect(params.redirect_uri, 'invalid_request', 'code_challenge required for S256')
  }

  // Redirect unauthenticated users to SSO login, preserving the full authorize URL
  const token   = req.cookies.get(TOKEN.ACCESS_COOKIE)?.value
  const payload = token ? await verifyAccessToken(token) : null

  if (!payload) {
    const loginUrl = new URL(ROUTE.LOGIN, req.url)
    loginUrl.searchParams.set('next', req.url) // come back here after login
    return NextResponse.redirect(loginUrl)
  }

  // User is authenticated — go to consent page
  const consentUrl = new URL('/oauth/authorize', req.url)
  const sp         = consentUrl.searchParams
  sp.set('client_id',    params.client_id)
  sp.set('redirect_uri', params.redirect_uri)
  sp.set('scope',        params.scope)
  sp.set('state',        params.state ?? '')
  if (params.code_challenge)       sp.set('code_challenge', params.code_challenge)
  if (params.code_challenge_method) sp.set('code_challenge_method', params.code_challenge_method)

  return NextResponse.redirect(consentUrl)
})

// ── POST: user approved consent → issue authorization code ───────────────────
export const POST = apiHandler(async (req: NextRequest) => {
  const token   = req.cookies.get(TOKEN.ACCESS_COOKIE)?.value
  const payload = token ? await verifyAccessToken(token) : null
  if (!payload) throw AppError.unauthorized()

  const data = parseBody(oauthConsentSchema, await req.json())

  const app = await ApplicationRepository.findByClientId(data.client_id)
  if (!app?.isActive) throw AppError.invalidClient()

  assertSafeRedirect(data.redirect_uri, app.redirectUris)

  const scopes = data.scope.split(' ').filter(s => app.allowedScopes.includes(s))
  if (scopes.length === 0) {
    // RFC 6749 §4.1.2.1: OAuth errors use {error, error_description} format
    return NextResponse.json({ error: 'invalid_scope', error_description: 'No valid scopes requested' }, { status: 400 })
  }

  const result = await OAuthService.issueAuthorizationCode({
    userId:               payload.sub,
    app,
    redirectUri:          data.redirect_uri,
    scopes,
    codeChallenge:        data.code_challenge,
    codeChallengeMethod:  data.code_challenge_method,
    state:                data.state,
  })

  return NextResponse.json({ success: true, redirectUrl: result.redirectUrl })
})
