// src/app/api/oauth/logout/route.ts
/**
 * RP-Initiated Logout (OpenID Connect Session Management)
 * Logs user out of SSO and redirects back to the client app.
 */
import { NextRequest, NextResponse } from 'next/server'
import { apiHandler } from '@/lib/errors/apiHandler'
import { TOKEN } from '@/lib/constants'
import { verifyAccessToken } from '@/lib/token'
import { AuthService } from '@/lib/services/AuthService'
import { ApplicationRepository } from '@/lib/repositories/ApplicationRepository'
import { assertSafeRedirect } from '@/lib/security/guards'

async function handleLogout(req: NextRequest): Promise<NextResponse> {
  const { searchParams } = new URL(req.url)
  const postLogoutUri = searchParams.get('post_logout_redirect_uri')
  const clientId      = searchParams.get('client_id')
  const state         = searchParams.get('state')

  // Logout current user
  const token   = req.cookies.get(TOKEN.ACCESS_COOKIE)?.value
  const payload = token ? await verifyAccessToken(token) : null
  if (payload) await AuthService.logout(payload.sub)

  const clearCookies = (res: NextResponse) => {
    res.cookies.delete(TOKEN.ACCESS_COOKIE)
    res.cookies.delete(TOKEN.REFRESH_COOKIE)
    return res
  }

  // Validate and redirect back to the client application
  if (postLogoutUri && clientId) {
    try {
      const app = await ApplicationRepository.findByClientId(clientId)
      if (app?.isActive) {
        // Ensure the post-logout URI is registered for this client
        const registeredOrigins = app.redirectUris.map(u => new URL(u).origin)
        const targetOrigin      = new URL(postLogoutUri).origin
        if (registeredOrigins.includes(targetOrigin)) {
          const dest = new URL(postLogoutUri)
          if (state) dest.searchParams.set('state', state)
          return clearCookies(NextResponse.redirect(dest))
        }
      }
    } catch { /* fall through to default redirect */ }
  }

  return clearCookies(NextResponse.redirect(new URL('/login', req.url)))
}

export const GET  = apiHandler(handleLogout)
export const POST = apiHandler(handleLogout)
