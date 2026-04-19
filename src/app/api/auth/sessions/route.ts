// src/app/api/auth/sessions/route.ts
import { NextRequest } from 'next/server'
import { apiHandler, apiSuccess, apiMessage } from '@/lib/errors/apiHandler'
import { requireAuth } from '@/lib/guards/routeGuards'
import { AppError } from '@/lib/errors/AppError'
import { AuthService } from '@/lib/services/AuthService'
import { prisma } from '@/lib/prisma'

const SESSION_SELECT = {
  id: true, ipAddress: true, computerName: true,
  userAgent: true, createdAt: true, lastUsedAt: true, expiresAt: true,
} as const

export const GET = apiHandler(async (req: NextRequest) => {
  const payload  = await requireAuth(req)
  const sessions = await prisma.session.findMany({
    where:   { userId: payload.sub, isActive: true },
    select:  SESSION_SELECT,
    orderBy: { lastUsedAt: 'desc' },
  })
  return apiSuccess(sessions)
})

export const DELETE = apiHandler(async (req: NextRequest) => {
  const payload = await requireAuth(req)
  let body: { sessionId?: string; revokeAll?: boolean } = {}
  try { body = await req.json() } catch { /* empty body ok */ }

  if (body.revokeAll) {
    await AuthService.logout(payload.sub) // no sessionId = revoke all
    return apiMessage('All sessions revoked')
  }

  if (body.sessionId) {
    // Scope by userId to prevent IDOR — user can only revoke their own sessions
    const session = await prisma.session.findFirst({
      where:  { id: body.sessionId, userId: payload.sub },
      select: { id: true },
    })
    if (!session) throw AppError.notFound('Session')

    await prisma.session.update({
      where: { id: body.sessionId },
      data:  { isActive: false },
    })
    return apiMessage('Session revoked')
  }

  throw AppError.validation('Provide sessionId or revokeAll: true')
})
