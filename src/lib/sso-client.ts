/**
 * SSO Client SDK — for use in client applications
 * 
 * Install in your client app:
 *   Copy this file to your project or install as a package.
 * 
 * Usage:
 *   import { SSOClient } from './sso-client'
 *   
 *   const sso = new SSOClient({
 *     issuer:       'https://your-sso.com',
 *     clientId:     'your-client-id',
 *     clientSecret: 'your-client-secret',  // server-side only!
 *     redirectUri:  'https://your-app.com/auth/callback',
 *   })
 */

export interface SSOConfig {
  issuer:       string
  clientId:     string
  clientSecret?: string   // only needed server-side
  redirectUri:  string
  scopes?:      string[]  // default: ['openid','profile','email','roles']
}

export interface SSOTokens {
  access_token:  string
  refresh_token: string
  id_token?:     string
  token_type:    string
  expires_in:    number
  scope:         string
}

export interface SSOUser {
  sub:        string
  name:       string
  email:      string
  username:   string
  picture?:   string
  sso_admin:  boolean
  role?:      string
  role_label?: string
  permissions?: string[]
  app_id?:    string
  app_slug?:  string
  app_roles?: {
    app_id: string; app_name: string; app_slug: string
    role: string; role_label: string; permissions: string[]
  }[]
}

export interface IntrospectionResult {
  active:       boolean
  sub?:         string
  email?:       string
  username?:    string
  name?:        string
  role?:        string
  role_label?:  string
  permissions?: string[]
  sso_admin?:   boolean
  exp?:         number
}

export class SSOClient {
  private config: Required<SSOConfig>
  private endpoints?: Record<string, string>

  constructor(config: SSOConfig) {
    this.config = {
      scopes: ['openid', 'profile', 'email', 'roles'],
      clientSecret: '',
      ...config,
    }
  }

  // ── Discover endpoints from OIDC discovery document ────────────────────────
  async discover(): Promise<void> {
    const url = `${this.config.issuer}/.well-known/openid-configuration`
    const res = await fetch(url)
    if (!res.ok) throw new Error(`Discovery failed: ${res.status}`)
    this.endpoints = await res.json()
  }

  private getEndpoint(key: string): string {
    if (!this.endpoints) throw new Error('Call discover() first, or endpoints not loaded')
    const url = this.endpoints[key]
    if (!url) throw new Error(`Endpoint "${key}" not found in discovery document`)
    return url
  }

  // ── Build authorization URL (for redirect) ─────────────────────────────────
  buildAuthorizationUrl(options?: {
    state?:         string
    nonce?:         string
    codeChallenge?: string
    codeChallengeMethod?: 'S256' | 'plain'
  }): string {
    const authUrl = this.endpoints?.authorization_endpoint
      || `${this.config.issuer}/api/oauth/authorize`

    const params = new URLSearchParams({
      response_type: 'code',
      client_id:     this.config.clientId,
      redirect_uri:  this.config.redirectUri,
      scope:         this.config.scopes.join(' '),
    })

    if (options?.state)               params.set('state',                options.state)
    if (options?.nonce)               params.set('nonce',                options.nonce)
    if (options?.codeChallenge)       params.set('code_challenge',       options.codeChallenge)
    if (options?.codeChallengeMethod) params.set('code_challenge_method', options.codeChallengeMethod)

    return `${authUrl}?${params.toString()}`
  }

  // ── Exchange authorization code for tokens ─────────────────────────────────
  async exchangeCode(code: string, codeVerifier?: string): Promise<SSOTokens> {
    const tokenUrl = this.endpoints?.token_endpoint
      || `${this.config.issuer}/api/oauth/token`

    const body = new URLSearchParams({
      grant_type:   'authorization_code',
      client_id:    this.config.clientId,
      redirect_uri: this.config.redirectUri,
      code,
    })

    if (this.config.clientSecret) body.set('client_secret', this.config.clientSecret)
    if (codeVerifier)             body.set('code_verifier', codeVerifier)

    const res = await fetch(tokenUrl, {
      method:  'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body:    body.toString(),
    })

    if (!res.ok) {
      const err = await res.json()
      throw new Error(`Token exchange failed: ${err.error} — ${err.error_description}`)
    }

    return res.json()
  }

  // ── Refresh access token ───────────────────────────────────────────────────
  async refreshToken(refreshToken: string): Promise<SSOTokens> {
    const tokenUrl = this.endpoints?.token_endpoint
      || `${this.config.issuer}/api/oauth/token`

    const body = new URLSearchParams({
      grant_type:    'refresh_token',
      client_id:     this.config.clientId,
      refresh_token: refreshToken,
    })
    if (this.config.clientSecret) body.set('client_secret', this.config.clientSecret)

    const res = await fetch(tokenUrl, {
      method:  'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body:    body.toString(),
    })

    if (!res.ok) {
      const err = await res.json()
      throw new Error(`Token refresh failed: ${err.error}`)
    }

    return res.json()
  }

  // ── Get user info from access token ───────────────────────────────────────
  async getUserInfo(accessToken: string): Promise<SSOUser> {
    const userInfoUrl = this.endpoints?.userinfo_endpoint
      || `${this.config.issuer}/api/oauth/userinfo`

    const res = await fetch(userInfoUrl, {
      headers: { Authorization: `Bearer ${accessToken}` }
    })

    if (!res.ok) throw new Error(`UserInfo failed: ${res.status}`)
    return res.json()
  }

  // ── Introspect token (server-side validation) ──────────────────────────────
  async introspect(token: string): Promise<IntrospectionResult> {
    const introspectUrl = this.endpoints?.introspection_endpoint
      || `${this.config.issuer}/api/oauth/introspect`

    if (!this.config.clientSecret) {
      throw new Error('clientSecret required for token introspection')
    }

    const credentials = Buffer.from(`${this.config.clientId}:${this.config.clientSecret}`).toString('base64')

    const res = await fetch(introspectUrl, {
      method: 'POST',
      headers: {
        'Content-Type':  'application/x-www-form-urlencoded',
        'Authorization': `Basic ${credentials}`,
      },
      body: new URLSearchParams({ token }).toString(),
    })

    return res.json()
  }

  // ── Revoke token ───────────────────────────────────────────────────────────
  async revokeToken(token: string): Promise<void> {
    const revokeUrl = this.endpoints?.revocation_endpoint
      || `${this.config.issuer}/api/oauth/revoke`

    await fetch(revokeUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        token,
        client_id:     this.config.clientId,
        client_secret: this.config.clientSecret,
      }).toString(),
    })
  }

  // ── Client credentials grant (machine-to-machine) ─────────────────────────
  async getClientCredentialsToken(): Promise<SSOTokens> {
    const tokenUrl = this.endpoints?.token_endpoint
      || `${this.config.issuer}/api/oauth/token`

    const credentials = Buffer.from(`${this.config.clientId}:${this.config.clientSecret}`).toString('base64')

    const res = await fetch(tokenUrl, {
      method: 'POST',
      headers: {
        'Content-Type':  'application/x-www-form-urlencoded',
        'Authorization': `Basic ${credentials}`,
      },
      body: new URLSearchParams({ grant_type: 'client_credentials' }).toString(),
    })

    if (!res.ok) {
      const err = await res.json()
      throw new Error(`Client credentials failed: ${err.error}`)
    }

    return res.json()
  }

  // ── PKCE helper: generate code verifier + challenge ────────────────────────
  static async generatePKCE(): Promise<{ codeVerifier: string; codeChallenge: string }> {
    const array = new Uint8Array(32)
    crypto.getRandomValues(array)
    const codeVerifier = btoa(String.fromCharCode(...array))
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')

    const encoder  = new TextEncoder()
    const data     = encoder.encode(codeVerifier)
    const digest   = await crypto.subtle.digest('SHA-256', data)
    const base64   = btoa(String.fromCharCode(...new Uint8Array(digest)))
    const codeChallenge = base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')

    return { codeVerifier, codeChallenge }
  }

  // ── Generate random state ──────────────────────────────────────────────────
  static generateState(): string {
    const array = new Uint8Array(16)
    crypto.getRandomValues(array)
    return btoa(String.fromCharCode(...array)).replace(/[+/=]/g, '')
  }
}

/**
 * Example: Next.js App Router integration
 * 
 * // app/auth/login/route.ts
 * import { SSOClient } from '@/lib/sso-client'
 * 
 * export async function GET() {
 *   const sso = new SSOClient({
 *     issuer:      process.env.SSO_ISSUER!,
 *     clientId:    process.env.SSO_CLIENT_ID!,
 *     redirectUri: `${process.env.APP_URL}/auth/callback`,
 *   })
 *   await sso.discover()
 *   const { codeVerifier, codeChallenge } = await SSOClient.generatePKCE()
 *   const state = SSOClient.generateState()
 * 
 *   // Store verifier in session/cookie
 *   const response = NextResponse.redirect(sso.buildAuthorizationUrl({ state, codeChallenge, codeChallengeMethod: 'S256' }))
 *   response.cookies.set('pkce_verifier', codeVerifier, { httpOnly: true })
 *   response.cookies.set('oauth_state',   state,         { httpOnly: true })
 *   return response
 * }
 * 
 * // app/auth/callback/route.ts
 * export async function GET(req: NextRequest) {
 *   const { searchParams } = new URL(req.url)
 *   const code     = searchParams.get('code')!
 *   const verifier = req.cookies.get('pkce_verifier')?.value!
 * 
 *   const sso = new SSOClient({ ... })
 *   await sso.discover()
 *   const tokens = await sso.exchangeCode(code, verifier)
 *   const user   = await sso.getUserInfo(tokens.access_token)
 * 
 *   // user.role, user.permissions are ready to use!
 *   // Store tokens in session, redirect to app
 * }
 */
