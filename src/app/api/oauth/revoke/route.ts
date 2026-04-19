// src/app/api/oauth/revoke/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { authenticateClient } from '@/lib/security/guards'
import { prisma } from '@/lib/prisma'

async function parseBody(req: NextRequest): Promise<Record<string, string>> {
  const ct = req.headers.get('content-type') ?? ''
  return ct.includes('application/x-www-form-urlencoded')
    ? Object.fromEntries(new URLSearchParams(await req.text()))
    : req.json().catch(() => ({}))
}

export async function POST(req: NextRequest) {
  const body = await parseBody(req)

  // RFC 7009: always return 200 — do not reveal if token existed
  try { await authenticateClient(req, body) } catch { return NextResponse.json({}) }

  if (body.token) {
    await prisma.refreshToken
      .updateMany({ where: { token: body.token }, data: { isRevoked: true } })
      .catch(() => {})
  }

  return NextResponse.json({})
}
