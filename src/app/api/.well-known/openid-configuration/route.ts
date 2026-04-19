// src/app/api/.well-known/openid-configuration/route.ts
import { NextRequest, NextResponse } from 'next/server'

export async function GET(req: NextRequest) {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL
    || `${req.nextUrl.protocol}//${req.nextUrl.host}`

  return NextResponse.json({
    issuer:                 baseUrl,
    authorization_endpoint: `${baseUrl}/api/oauth/authorize`,
    token_endpoint:         `${baseUrl}/api/oauth/token`,
    userinfo_endpoint:      `${baseUrl}/api/oauth/userinfo`,
    revocation_endpoint:    `${baseUrl}/api/oauth/revoke`,
    introspection_endpoint: `${baseUrl}/api/oauth/introspect`,
    jwks_uri:               `${baseUrl}/api/oauth/jwks`,
    end_session_endpoint:   `${baseUrl}/api/oauth/logout`,
    nik_redirect_endpoint:  `${baseUrl}/api/auth/nik-redirect`,
    response_types_supported:              ['code'],
    grant_types_supported:                 ['authorization_code', 'refresh_token', 'client_credentials'],
    subject_types_supported:               ['public'],
    id_token_signing_alg_values_supported: ['HS256'],
    token_endpoint_auth_methods_supported: ['client_secret_basic', 'client_secret_post'],
    code_challenge_methods_supported:      ['S256', 'plain'],
    scopes_supported: ['openid', 'profile', 'email', 'roles'],
    claims_supported: ['sub','iss','aud','exp','iat','name','email','username','picture','role','role_label','permissions','app_id','app_slug','sso_admin'],
  }, {
    headers: { 'Cache-Control': 'public, max-age=3600', 'Access-Control-Allow-Origin': '*' }
  })
}
