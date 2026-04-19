// src/app/api/oauth/token/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { OAuthService } from '@/lib/services/OAuthService'
import { authenticateClient } from '@/lib/security/guards'
import { checkRateLimit, getClientIp } from '@/lib/guards/security'
import { SECURITY } from '@/lib/constants'

function tokenError(error: string, description: string, status = 400): NextResponse {
  return NextResponse.json({ error, error_description: description }, { status })
}

async function parseFormOrJson(req: NextRequest): Promise<Record<string, string>> {
  const ct = req.headers.get('content-type') ?? ''
  if (ct.includes('application/x-www-form-urlencoded')) {
    return Object.fromEntries(new URLSearchParams(await req.text()))
  }
  return req.json().catch(() => ({}))
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req)
  checkRateLimit(`oauth-token:${ip}`, SECURITY.RATE_LIMIT.API)

  const body = await parseFormOrJson(req)

  let app
  try {
    app = await authenticateClient(req, body)
  } catch {
    return tokenError('invalid_client', 'Client authentication failed', 401)
  }

  const grantType = body.grant_type
  if (!grantType) return tokenError('invalid_request', 'grant_type is required')

  try {
    switch (grantType) {
      case 'authorization_code': {
        if (!body.code || !body.redirect_uri) {
          return tokenError('invalid_request', 'code and redirect_uri are required')
        }
        const tokens = await OAuthService.exchangeAuthorizationCode({
          code:         body.code,
          app,
          redirectUri:  body.redirect_uri,
          codeVerifier: body.code_verifier,
        })
        return NextResponse.json(tokens)
      }

      case 'refresh_token': {
        if (!body.refresh_token) return tokenError('invalid_request', 'refresh_token is required')
        const tokens = await OAuthService.refreshOAuthToken({ refreshToken: body.refresh_token, app })
        return NextResponse.json(tokens)
      }

      case 'client_credentials': {
        const tokens = await OAuthService.clientCredentials(app, body.scope)
        return NextResponse.json(tokens)
      }

      default:
        return tokenError('unsupported_grant_type', `Grant type "${grantType}" is not supported`)
    }
  } catch (err: any) {
    // Map AppError to OAuth error format
    const code = err.code ?? 'server_error'
    const msg  = err.message ?? 'An error occurred'
    if (err.code === 'INVALID_GRANT')  return tokenError('invalid_grant',  msg)
    if (err.code === 'INVALID_CLIENT') return tokenError('invalid_client', msg, 401)
    if (err.code === 'INVALID_SCOPE')  return tokenError('invalid_scope',  msg)
    console.error('[OAuth token error]', err)
    return tokenError('server_error', 'Internal server error', 500)
  }
}
