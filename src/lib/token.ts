// src/lib/token.ts
import { SignJWT, jwtVerify } from 'jose'
import { createHash, randomBytes } from 'crypto'
import type { JwtPayload, DeviceFingerprint } from '@/types'

const ACCESS_SECRET = new TextEncoder().encode(
  process.env.JWT_ACCESS_SECRET || 'CHANGE_THIS_ACCESS_SECRET_IN_PRODUCTION_MIN_32_CHARS'
)
const REFRESH_SECRET = new TextEncoder().encode(
  process.env.JWT_REFRESH_SECRET || 'CHANGE_THIS_REFRESH_SECRET_IN_PRODUCTION_MIN_32_CHARS'
)

const ACCESS_EXPIRY = process.env.JWT_ACCESS_EXPIRY || '15m'
const REFRESH_EXPIRY_DAYS = parseInt(process.env.JWT_REFRESH_DAYS || '7')

// ─── FINGERPRINT ──────────────────────────────────────────────────────────────
export function hashFingerprint(fingerprint: Partial<DeviceFingerprint>): string {
  const data = [
    fingerprint.ip || '',
    fingerprint.computerName || '',
    // Normalize user agent (strip version numbers for flexibility)
    (fingerprint.userAgent || '').split('/')[0],
  ].join('|')
  return createHash('sha256').update(data).digest('hex')
}

export function buildFingerprint(request: Request): DeviceFingerprint {
  const forwarded = request.headers.get('x-forwarded-for')
  const ip = forwarded?.split(',')[0]?.trim()
    || request.headers.get('x-real-ip')
    || '0.0.0.0'

  // Computer name can be sent as custom header from client-side JS
  const computerName = request.headers.get('x-computer-name') || undefined
  const userAgent = request.headers.get('user-agent') || ''

  return {
    ip,
    computerName,
    userAgent,
    hash: hashFingerprint({ ip, computerName, userAgent }),
  }
}

// ─── ACCESS TOKEN ─────────────────────────────────────────────────────────────
export async function signAccessToken(payload: Omit<JwtPayload, 'iat' | 'exp' | 'type'>): Promise<string> {
  return new SignJWT({ ...payload, type: 'access' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(ACCESS_EXPIRY)
    .sign(ACCESS_SECRET)
}

export async function verifyAccessToken(token: string): Promise<JwtPayload | null> {
  try {
    const { payload } = await jwtVerify(token, ACCESS_SECRET)
    return payload as unknown as JwtPayload
  } catch {
    return null
  }
}

// ─── REFRESH TOKEN ────────────────────────────────────────────────────────────
export async function signRefreshToken(payload: Omit<JwtPayload, 'iat' | 'exp' | 'type'>): Promise<string> {
  return new SignJWT({ ...payload, type: 'refresh' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${REFRESH_EXPIRY_DAYS}d`)
    .sign(REFRESH_SECRET)
}

export async function verifyRefreshToken(token: string): Promise<JwtPayload | null> {
  try {
    const { payload } = await jwtVerify(token, REFRESH_SECRET)
    return payload as unknown as JwtPayload
  } catch {
    return null
  }
}

// ─── FINGERPRINT VALIDATION ───────────────────────────────────────────────────
// NOTE: Strict validation can lock out users on IP changes (dynamic IPs, VPN, mobile).
// We offer two modes: STRICT (exact match) and RELAXED (computer name only).
export function validateFingerprint(
  tokenFingerprint: string,
  currentFingerprint: DeviceFingerprint,
  mode: 'strict' | 'relaxed' = 'relaxed'
): boolean {
  if (mode === 'strict') {
    // Full match: IP + computerName + userAgent prefix
    return tokenFingerprint === currentFingerprint.hash
  }
  // Relaxed: only match computer name component if available
  if (currentFingerprint.computerName) {
    const computerHash = createHash('sha256')
      .update(currentFingerprint.computerName)
      .digest('hex')
    return tokenFingerprint.startsWith(computerHash.substring(0, 8))
  }
  // If no computer name, skip fingerprint check (accept any)
  return true
}

// ─── SECURE RANDOM TOKEN ──────────────────────────────────────────────────────
export function generateSecureToken(bytes = 48): string {
  return randomBytes(bytes).toString('base64url')
}

// ─── REFRESH TOKEN EXPIRY DATE ────────────────────────────────────────────────
export function getRefreshTokenExpiry(): Date {
  const d = new Date()
  d.setDate(d.getDate() + REFRESH_EXPIRY_DAYS)
  return d
}

export function getAccessTokenExpiry(): Date {
  const minutes = parseInt(ACCESS_EXPIRY.replace('m', '')) || 15
  return new Date(Date.now() + minutes * 60 * 1000)
}
