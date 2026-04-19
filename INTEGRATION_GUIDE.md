# SSO Integration Guide

Panduan lengkap untuk menghubungkan aplikasi klien ke SSO Portal.

---

## Daftar Isi

1. [Daftarkan Aplikasi](#1-daftarkan-aplikasi)
2. [Flow OAuth2 Standard](#2-flow-oauth2-standard)
3. [Flow NIK Login](#3-flow-nik-login)
4. [Verifikasi Token](#4-verifikasi-token)
5. [Token Claims Reference](#5-token-claims-reference)
6. [Error Codes](#6-error-codes)
7. [Quick Start per Framework](#7-quick-start-per-framework)

---

## 1. Daftarkan Aplikasi

Login ke SSO Portal sebagai admin → **Applications** → **New Application**

Isi:
- **Name**: nama tampilan aplikasi Anda
- **Slug**: identifier unik (huruf kecil, strip) → `erp-system`
- **Redirect URIs**: URL callback setelah login → `https://myapp.com/auth/callback`
- **NIK Login URL** *(opsional)*: URL halaman entry NIK di aplikasi Anda

Setelah dibuat, Anda mendapat:
```
Client ID:     xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
Client Secret: xxxxxxxx-xxxx-xxxxxxxx-xxxx-xxxxxxxxxxxx   ← simpan sekarang!
```

---

## 2. Flow OAuth2 Standard

### Step 1 — Redirect user ke SSO

```
GET https://your-sso.com/api/oauth/authorize
  ?response_type=code
  &client_id=YOUR_CLIENT_ID
  &redirect_uri=https://myapp.com/auth/callback
  &scope=openid profile email roles
  &state=RANDOM_STRING
  &code_challenge=BASE64URL_SHA256(code_verifier)   ← PKCE (recommended)
  &code_challenge_method=S256
```

### Step 2 — User login & approve di SSO, SSO redirect ke:

```
https://myapp.com/auth/callback
  ?code=AUTHORIZATION_CODE
  &state=RANDOM_STRING
```

### Step 3 — Exchange code for tokens

```http
POST https://your-sso.com/api/oauth/token
Content-Type: application/x-www-form-urlencoded

grant_type=authorization_code
&client_id=YOUR_CLIENT_ID
&client_secret=YOUR_CLIENT_SECRET
&redirect_uri=https://myapp.com/auth/callback
&code=AUTHORIZATION_CODE
&code_verifier=PKCE_VERIFIER
```

**Response:**
```json
{
  "access_token":  "eyJhbGci...",
  "refresh_token": "dGhpcyBpcyBh...",
  "id_token":      "eyJhbGci...",
  "token_type":    "Bearer",
  "expires_in":    900,
  "scope":         "openid profile email roles"
}
```

### Step 4 — Get user info

```http
GET https://your-sso.com/api/oauth/userinfo
Authorization: Bearer ACCESS_TOKEN
```

**Response:**
```json
{
  "sub":        "user-uuid",
  "name":       "John Doe",
  "email":      "john@company.com",
  "username":   "johndoe",
  "role":       "manager",
  "role_label": "Manager",
  "permissions": ["read", "write", "approve"],
  "app_slug":   "erp-system",
  "sso_admin":  false
}
```

---

## 3. Flow NIK Login

Jika aplikasi Anda mengumpulkan NIK di halaman sendiri sebelum login SSO:

### Setup di SSO Admin

Set **NIK Login URL** pada aplikasi Anda:  
`https://myapp.com/nik-entry`

### Alur

```
1. User klik "Login with NIK" di aplikasi Anda
   ↓
2. Aplikasi redirect ke:
   https://your-sso.com/api/auth/nik-redirect?app=your-app-slug
   ↓
3. SSO redirect ke myapp.com/nik-entry dengan parameter:
   ?sso_authorize_url=https://your-sso.com/api/oauth/authorize?...
   &sso_app=your-app-slug
   ↓
4. Halaman /nik-entry di aplikasi Anda:
   - Tampilkan form input NIK
   - User input NIK → simpan sementara
   - Redirect ke sso_authorize_url
   ↓
5. SSO login page tampil dalam mode NIK
   - User input password (NIK sudah ter-prefill)
   ↓
6. SSO redirect ke /auth/callback dengan authorization code
   ↓
7. Exchange code for tokens (normal flow)
```

### Contoh halaman NIK entry (`/nik-entry`):

```typescript
// myapp.com/src/app/nik-entry/page.tsx
'use client'
import { useSearchParams, useRouter } from 'next/navigation'
import { useState } from 'react'

export default function NikEntryPage() {
  const searchParams  = useSearchParams()
  const authorizeUrl  = searchParams.get('sso_authorize_url')!
  const [nik, setNik] = useState('')

  const handleSubmit = () => {
    // Append NIK to authorize URL so SSO pre-fills it
    const url = new URL(authorizeUrl)
    url.searchParams.set('login_hint', nik)
    url.searchParams.set('login_method', 'nik')
    window.location.href = url.toString()
  }

  return (
    <div>
      <h1>Enter your NIK</h1>
      <input value={nik} onChange={e => setNik(e.target.value)} maxLength={16} />
      <button onClick={handleSubmit}>Continue</button>
    </div>
  )
}
```

---

## 4. Verifikasi Token

### A. Introspect (Recommended — server-side)

```http
POST https://your-sso.com/api/oauth/introspect
Authorization: Basic base64(client_id:client_secret)
Content-Type: application/x-www-form-urlencoded

token=ACCESS_TOKEN
```

**Active response:**
```json
{
  "active":       true,
  "sub":          "user-uuid",
  "email":        "john@company.com",
  "role":         "manager",
  "permissions":  ["read","write","approve"],
  "sso_admin":    false,
  "exp":          1719000000,
  "iat":          1718999100
}
```

**Inactive response:**
```json
{ "active": false }
```

### B. Using the withSSOAuth wrapper (Next.js)

```typescript
// Copy sso-server-auth.ts to your project, then:

export const GET = withSSOAuth(async (req, ctx, user) => {
  // user is verified SSOTokenClaims
  return Response.json({ hello: user.name })
})

// With permission check:
export const DELETE = withSSOAuth(
  async (req, ctx, user) => Response.json({ ok: true }),
  { requiredPermissions: ['delete'] }
)

// With role check:
export const POST = withSSOAuth(
  async (req, ctx, user) => Response.json({ ok: true }),
  { requiredRoles: ['manager', 'admin'] }
)
```

### C. Manual verification

```typescript
import { introspectToken, hasPermission } from './sso-server-auth'

const user = await introspectToken(
  token,
  process.env.SSO_ISSUER!,
  process.env.SSO_CLIENT_ID!,
  process.env.SSO_CLIENT_SECRET!
)

if (hasPermission(user, 'export')) {
  // allow export
}
```

### D. Client-side (refresh token flow)

```typescript
// Auto-refresh using the SSOClient
const sso = new SSOClient({ ... })
const newTokens = await sso.refreshToken(storedRefreshToken)
// Store new tokens, old refresh token is now revoked
```

---

## 5. Token Claims Reference

| Claim | Type | Description | Scope |
|---|---|---|---|
| `sub` | string | User UUID | openid |
| `iss` | string | SSO issuer URL | openid |
| `aud` | string | Client ID | openid |
| `exp` | number | Expiry timestamp | openid |
| `iat` | number | Issued at | openid |
| `email` | string | User email | email |
| `name` | string | Full name | profile |
| `username` | string | Username | profile |
| `picture` | string? | Avatar URL | profile |
| `role` | string | Role in this app | roles |
| `role_label` | string | Display label | roles |
| `permissions` | string[] | Permission list | roles |
| `app_id` | string | App UUID | roles |
| `app_slug` | string | App slug | roles |
| `sso_admin` | boolean | SSO portal admin | (always) |

---

## 6. Error Codes

### Authorization errors (redirect)

| error | Cause |
|---|---|
| `invalid_request` | Missing or invalid parameters |
| `unauthorized_client` | Client ID not recognized |
| `access_denied` | User denied consent |
| `invalid_scope` | Requested scope not allowed |

### Token endpoint errors (JSON)

| error | Cause |
|---|---|
| `invalid_client` | Bad client_id or client_secret |
| `invalid_grant` | Code used/expired, verifier mismatch |
| `invalid_request` | Missing required parameters |
| `unsupported_grant_type` | Grant type not supported |

### Introspect / API errors

| HTTP | code | Cause |
|---|---|---|
| 401 | `NO_TOKEN` | No Authorization header |
| 401 | `INVALID_TOKEN` | Token expired/invalid |
| 403 | `INSUFFICIENT_PERMISSIONS` | Missing permission |
| 403 | `INSUFFICIENT_ROLE` | Missing role |
| 403 | `FORBIDDEN` | Not SSO admin |

---

## 7. Quick Start per Framework

### Next.js (App Router)

```bash
# 1. Copy these files to your project:
#    src/lib/sso-client.ts
#    src/lib/sso-server-auth.ts

# 2. Add to .env.local:
SSO_ISSUER=http://localhost:3000
SSO_CLIENT_ID=your-client-id
SSO_CLIENT_SECRET=your-client-secret
APP_URL=http://localhost:3001

# 3. Create auth routes (see example-client-app/)
#    src/app/auth/login/route.ts
#    src/app/auth/callback/route.ts
#    src/app/auth/refresh/route.ts
#    src/app/auth/logout/route.ts
```

### Express.js

```typescript
import express from 'express'
import { introspectToken, hasPermission } from './sso-server-auth'

const app = express()

// Auth middleware
const requireAuth = async (req: any, res: any, next: any) => {
  const token = req.headers.authorization?.split(' ')[1]
  if (!token) return res.status(401).json({ error: 'Unauthorized' })

  try {
    req.user = await introspectToken(token, process.env.SSO_ISSUER!, ...)
    next()
  } catch (err) {
    res.status(401).json({ error: 'Invalid token' })
  }
}

app.get('/api/data', requireAuth, (req: any, res) => {
  res.json({ user: req.user })
})

app.delete('/api/data/:id', requireAuth, (req: any, res) => {
  if (!hasPermission(req.user, 'delete')) {
    return res.status(403).json({ error: 'Permission denied' })
  }
  res.json({ deleted: true })
})
```

### Laravel (PHP)

```php
// Install: composer require firebase/php-jwt guzzlehttp/guzzle

class SSOMiddleware {
    public function handle($request, Closure $next) {
        $token = $request->bearerToken();
        if (!$token) return response()->json(['error' => 'Unauthorized'], 401);

        $response = Http::withHeaders([
            'Authorization' => 'Basic ' . base64_encode(config('sso.client_id') . ':' . config('sso.client_secret')),
            'Content-Type'  => 'application/x-www-form-urlencoded',
        ])->post(config('sso.issuer') . '/api/oauth/introspect', ['token' => $token]);

        $data = $response->json();
        if (!($data['active'] ?? false)) {
            return response()->json(['error' => 'Invalid token'], 401);
        }

        $request->merge(['sso_user' => $data]);
        return $next($request);
    }
}
```

### Auto-discovery (any language)

```bash
# Fetch all endpoints automatically:
curl https://your-sso.com/.well-known/openid-configuration
```

---

## Environment Variables Reference

```env
# In SSO Portal (.env.local):
DATABASE_URL=postgresql://...
JWT_ACCESS_SECRET=<min 48 chars random>
JWT_REFRESH_SECRET=<min 48 chars random>
JWT_ACCESS_EXPIRY=15m
JWT_REFRESH_DAYS=7
NEXT_PUBLIC_APP_URL=https://your-sso.com

# In client apps:
SSO_ISSUER=https://your-sso.com
SSO_CLIENT_ID=<from SSO admin panel>
SSO_CLIENT_SECRET=<from SSO admin panel>
APP_URL=https://your-app.com
```
