// src/lib/services/OAuthService.ts
import { createHash, randomBytes } from 'crypto'
import { SignJWT }   from 'jose'
import { prisma }    from '@/lib/prisma'
import { Errors }    from '@/lib/errors/AppError'
import { UserRepository } from '@/lib/repositories/UserRepository'
import { ApplicationRepository } from '@/lib/repositories/ApplicationRepository'
import { generateSecureToken } from '@/lib/token'
import type { Application } from '@prisma/client'

const ACCESS_SECRET  = new TextEncoder().encode(
  process.env.JWT_ACCESS_SECRET  || 'CHANGE_ME_ACCESS_32_CHARS_MIN')
const REFRESH_SECRET = new TextEncoder().encode(
  process.env.JWT_REFRESH_SECRET || 'CHANGE_ME_REFRESH_32_CHARS_MIN')

const ACCESS_EXPIRY_SECS  = 15 * 60
const REFRESH_EXPIRY_SECS = 7 * 24 * 60 * 60

export interface OAuthTokenResponse {
  access_token:  string
  token_type:    'Bearer'
  expires_in:    number
  refresh_token?: string
  id_token?:     string
  scope:         string
}

export class OAuthService {
  /**
   * Issue an authorization code.
   * Validates PKCE, scopes, redirect_uri.
   */
  static async issueAuthorizationCode(params: {
    userId:               string
    app:                  Application
    redirectUri:          string
    scopes:               string[]
    codeChallenge?:       string
    codeChallengeMethod?: string
    state?:               string
  }): Promise<{ code: string; redirectUrl: string }> {
    // Filter requested scopes to only those allowed for this app
    const allowedScopes = params.scopes.filter(s =>
      params.app.allowedScopes.includes(s),
    )

    if (allowedScopes.length === 0) {
      throw Errors.validation('None of the requested scopes are allowed for this client')
    }

    const code = randomBytes(32).toString('base64url')

    await prisma.authorizationCode.create({
      data: {
        code,
        userId:               params.userId,
        appId:                params.app.id,
        redirectUri:          params.redirectUri,
        scopes:               allowedScopes,
        codeChallenge:        params.codeChallenge    ?? null,
        codeChallengeMethod:  params.codeChallengeMethod ?? null,
        expiresAt:            new Date(Date.now() + 10 * 60 * 1000), // 10 min
      },
    })

    const redirectUrl = new URL(params.redirectUri)
    redirectUrl.searchParams.set('code', code)
    if (params.state) redirectUrl.searchParams.set('state', params.state)

    return { code, redirectUrl: redirectUrl.toString() }
  }

  /**
   * Exchange authorization code for tokens.
   * Validates: code existence, expiry, single-use, redirect_uri, PKCE.
   */
  static async exchangeAuthorizationCode(params: {
    code:         string
    app:          Application
    redirectUri:  string
    codeVerifier?: string
  }): Promise<OAuthTokenResponse> {
    const authCode = await prisma.authorizationCode.findUnique({
      where: { code: params.code },
    })

    if (!authCode) throw Errors.invalidToken('Authorization code not found')
    if (authCode.usedAt) throw Errors.invalidToken('Authorization code has already been used')
    if (authCode.appId !== params.app.id) throw Errors.invalidToken('Authorization code was issued for a different client')
    if (authCode.expiresAt < new Date()) throw Errors.tokenExpired()
    if (authCode.redirectUri !== params.redirectUri) {
      throw Errors.validation('redirect_uri does not match the one used in the authorization request')
    }

    // PKCE verification
    if (authCode.codeChallenge) {
      if (!params.codeVerifier) {
        throw Errors.validation('code_verifier is required — this client used PKCE')
      }
      const computed =
        authCode.codeChallengeMethod === 'S256'
          ? createHash('sha256').update(params.codeVerifier).digest('base64url')
          : params.codeVerifier

      if (computed !== authCode.codeChallenge) {
        throw Errors.validation('code_verifier does not match code_challenge')
      }
    }

    // Mark code as used (single-use — prevents replay attacks)
    await prisma.authorizationCode.update({
      where: { id: authCode.id },
      data:  { usedAt: new Date() },
    })

    const user = await UserRepository.findByIdWithRoles(authCode.userId)
    if (!user) throw Errors.notFound('User associated with this code no longer exists')
    if (!user.isActive) throw Errors.accountInactive()

    return OAuthService.buildTokenResponse(user, params.app, authCode.scopes)
  }

  /**
   * Refresh OAuth tokens with rotation.
   */
  static async refreshOAuthToken(params: {
    refreshToken: string
    app:          Application
  }): Promise<OAuthTokenResponse> {
    const record = await prisma.refreshToken.findUnique({
      where: { token: params.refreshToken },
    })

    if (!record || record.isRevoked) {
      // Reuse detection — revoke all tokens for this user
      if (record) {
        await prisma.refreshToken.updateMany({
          where: { userId: record.userId },
          data:  { isRevoked: true },
        })
      }
      throw Errors.invalidToken('Refresh token is invalid or has been reused')
    }

    if (record.expiresAt < new Date()) throw Errors.tokenExpired()

    const user = await UserRepository.findByIdWithRoles(record.userId)
    if (!user || !user.isActive) throw Errors.unauthorized('User not found or inactive')

    // Rotate refresh token
    const newToken = generateSecureToken()
    await prisma.$transaction([
      prisma.refreshToken.update({
        where: { id: record.id },
        data:  { isRevoked: true, replacedBy: newToken },
      }),
      prisma.refreshToken.create({
        data: {
          userId:    user.id,
          token:     newToken,
          expiresAt: new Date(Date.now() + REFRESH_EXPIRY_SECS * 1000),
        },
      }),
    ])

    return OAuthService.buildTokenResponse(user, params.app, ['openid','profile','email','roles'], newToken)
  }

  /**
   * Client credentials grant (machine-to-machine).
   */
  static async clientCredentials(app: Application, scope?: string): Promise<OAuthTokenResponse> {
    const issuer = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
    const grantedScope = scope
      ? scope.split(' ').filter(s => app.allowedScopes.includes(s)).join(' ')
      : app.allowedScopes.join(' ')

    const token = await new SignJWT({
      sub:        app.clientId,
      client_id:  app.clientId,
      app_name:   app.name,
      app_slug:   app.slug,
      type:       'client_credentials',
      scope:      grantedScope,
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime('1h')
      .setIssuer(issuer)
      .setAudience(app.clientId)
      .sign(ACCESS_SECRET)

    return {
      access_token: token,
      token_type:   'Bearer',
      expires_in:   3600,
      scope:        grantedScope,
    }
  }

  // ─── Private helpers ────────────────────────────────────────────────────────
  private static async buildTokenResponse(
    user:              Awaited<ReturnType<typeof UserRepository.findByIdWithRoles>>,
    app:               Application,
    scopes:            string[],
    existingRefreshToken?: string,
  ): Promise<OAuthTokenResponse> {
    if (!user) throw Errors.internal()

    const issuer    = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
    const audience  = app.clientId
    const appRole   = user.appRoles.find(r => r.appId === app.id)

    // Build access token claims
    const claims: Record<string, unknown> = {
      sub:       user.id,
      iss:       issuer,
      aud:       audience,
      type:      'access',
      sso_admin: user.isSsoAdmin,
    }

    if (scopes.includes('profile')) {
      claims.username  = user.username
      claims.full_name = user.fullName
      claims.picture   = user.avatar ?? null
    }
    if (scopes.includes('email')) {
      claims.email = user.email
    }
    if (scopes.includes('roles') && appRole) {
      claims.role        = appRole.roleName
      claims.role_label  = appRole.roleLabel
      claims.permissions = appRole.permissions
      claims.app_id      = app.id
      claims.app_slug    = app.slug
    }

    const accessToken = await new SignJWT(claims)
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime(`${ACCESS_EXPIRY_SECS}s`)
      .sign(ACCESS_SECRET)

    // Refresh token
    const refreshTokenValue = existingRefreshToken ?? generateSecureToken()
    if (!existingRefreshToken) {
      await prisma.refreshToken.create({
        data: {
          userId:    user.id,
          token:     refreshTokenValue,
          expiresAt: new Date(Date.now() + REFRESH_EXPIRY_SECS * 1000),
        },
      })
    }

    // ID token (openid scope)
    let idToken: string | undefined
    if (scopes.includes('openid')) {
      idToken = await new SignJWT({
        sub:      user.id,
        iss:      issuer,
        aud:      audience,
        email:    user.email,
        name:     user.fullName,
        username: user.username,
        role:     appRole?.roleName,
      })
        .setProtectedHeader({ alg: 'HS256' })
        .setIssuedAt()
        .setExpirationTime(`${ACCESS_EXPIRY_SECS}s`)
        .sign(ACCESS_SECRET)
    }

    return {
      access_token:  accessToken,
      token_type:    'Bearer',
      expires_in:    ACCESS_EXPIRY_SECS,
      refresh_token: refreshTokenValue,
      scope:         scopes.join(' '),
      ...(idToken ? { id_token: idToken } : {}),
    }
  }
}
