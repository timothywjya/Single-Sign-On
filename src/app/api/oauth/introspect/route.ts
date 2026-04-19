// src/app/api/oauth/introspect/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { authenticateClient } from '@/lib/security/guards'
import { checkRateLimit, getClientIp } from '@/lib/guards/security'
import { SECURITY } from '@/lib/constants'
import { jwtVerify } from 'jose'

const ACCESS_SECRET = new TextEncoder().encode(
  process.env.JWT_ACCESS_SECRET || 'CHANGE_ME_32_CHARS_MIN'
)

async function parseBody(req: NextRequest): Promise<Record<string, string>> {
  const ct = req.headers.get('content-type') ?? ''
  if (ct.includes('application/x-www-form-urlencoded')) {
    return Object.fromEntries(new URLSearchParams(await req.text()))
  }
  return req.json().catch(() => ({}))
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req)
  checkRateLimit(`introspect:${ip}`, SECURITY.RATE_LIMIT.API)

  const body = await parseBody(req)

  // Authenticate the requesting client
  try {
    await authenticateClient(req, body)
  } catch {
    return NextResponse.json({ active: false }, { status: 401 })
  }

  const { token } = body
  if (!token) return NextResponse.json({ active: false })

  try {
    const { payload } = await jwtVerify(token, ACCESS_SECRET)
    const p = payload as Record<string, unknown>

    // Refresh tokens must not be used for introspection
    if (p.type === 'refresh') return NextResponse.json({ active: false })

    return NextResponse.json({
      active:      true,
      sub:         payload.sub,
      iss:         payload.iss,
      aud:         payload.aud,
      exp:         payload.exp,
      iat:         payload.iat,
      token_type:  'Bearer',
      ...(p.email       ? { email:       p.email }       : {}),
      ...(p.username    ? { username:    p.username }    : {}),
      ...(p.full_name   ? { name:        p.full_name }   : {}),
      ...(p.role        ? { role:        p.role }        : {}),
      ...(p.role_label  ? { role_label:  p.role_label }  : {}),
      ...(p.permissions ? { permissions: p.permissions } : {}),
      ...(p.app_id      ? { app_id:      p.app_id }      : {}),
      ...(p.app_slug    ? { app_slug:    p.app_slug }    : {}),
      ...(p.sso_admin !== undefined ? { sso_admin: p.sso_admin } : {}),
    })
  } catch {
    return NextResponse.json({ active: false })
  }
}
