// src/app/api/auth/nik-redirect/route.ts
/**
 * NIK Login Redirect
 * Redirects to the per-application NIK entry page with SSO context.
 */
import { NextRequest, NextResponse } from 'next/server'
import { apiHandler } from '@/lib/errors/apiHandler'
import { AppError } from '@/lib/errors/AppError'
import { checkRateLimit, getClientIp } from '@/lib/guards/security'
import { SECURITY } from '@/lib/constants'
import { ApplicationRepository } from '@/lib/repositories/ApplicationRepository'
import { assertSafeRedirect } from '@/lib/security/guards'

export const GET = apiHandler(async (req: NextRequest) => {
  const ip = getClientIp(req)
  checkRateLimit(`nik-redirect:${ip}`, SECURITY.RATE_LIMIT.API)

  const { searchParams } = new URL(req.url)
  const appSlug     = searchParams.get('app')
  const redirectTo  = searchParams.get('redirect_uri') ?? ''
  const state       = searchParams.get('state') ?? ''

  if (!appSlug) throw AppError.validation('app parameter is required')

  const app = await ApplicationRepository.findBySlug(appSlug)
  if (!app?.isActive) throw AppError.notFound('Application')

  const baseUrl     = process.env.NEXT_PUBLIC_APP_URL ?? `${req.nextUrl.protocol}//${req.nextUrl.host}`
  const callbackUri = redirectTo && app.redirectUris.includes(redirectTo)
    ? redirectTo
    : app.redirectUris[0]

  if (!callbackUri) throw AppError.validation('No registered redirect URI for this application')

  // If no NIK login URL configured, fall back to SSO login in NIK mode
  if (!app.nikLoginUrl) {
    const loginUrl = new URL('/login', baseUrl)
    loginUrl.searchParams.set('method', 'nik')
    if (redirectTo) loginUrl.searchParams.set('next', redirectTo)
    return NextResponse.redirect(loginUrl)
  }

  // Build the OAuth authorize URL the app should redirect back to
  const authorizeUrl = new URL(`${baseUrl}/api/oauth/authorize`)
  authorizeUrl.searchParams.set('response_type', 'code')
  authorizeUrl.searchParams.set('client_id',     app.clientId)
  authorizeUrl.searchParams.set('redirect_uri',  callbackUri)
  authorizeUrl.searchParams.set('scope',         'openid profile email roles')
  if (state) authorizeUrl.searchParams.set('state', state)

  // Redirect to the app's NIK entry page
  const nikUrl = new URL(app.nikLoginUrl)
  nikUrl.searchParams.set('sso_authorize_url', authorizeUrl.toString())
  nikUrl.searchParams.set('sso_app',           appSlug)
  nikUrl.searchParams.set('sso_issuer',        baseUrl)

  return NextResponse.redirect(nikUrl)
})
