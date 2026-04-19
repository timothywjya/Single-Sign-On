// src/app/api/oauth/jwks/route.ts
/**
 * JWKS (JSON Web Key Set) endpoint
 * GET /api/oauth/jwks
 * 
 * Returns public keys for JWT verification.
 * For HS256 (symmetric), this is used by trusted server-side clients only.
 * For production with RS256, replace with actual RSA public key.
 */
import { NextResponse } from 'next/server'

export async function GET() {
  // For HS256 symmetric keys, we don't expose the secret.
  // Return empty keys set — clients should use /api/oauth/introspect instead.
  // For RS256, you'd return the RSA public key here.
  return NextResponse.json({
    keys: [
      {
        kty: 'oct',
        use: 'sig',
        alg: 'HS256',
        kid: 'sso-hs256-key-1',
        // Note: HS256 key is symmetric — use introspect endpoint for validation
        // In production, migrate to RS256 and expose public key here
      }
    ]
  }, {
    headers: {
      'Cache-Control': 'public, max-age=3600',
    }
  })
}
