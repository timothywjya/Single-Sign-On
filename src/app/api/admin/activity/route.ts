// src/app/api/admin/activity/route.ts
import { NextRequest } from 'next/server'
import { z } from 'zod'
import { apiHandler, apiSuccess } from '@/lib/errors/apiHandler'
import { requireAuth, requireAdmin } from '@/lib/guards/routeGuards'
import { prisma } from '@/lib/prisma'

const querySchema = z.object({
  page:  z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(50),
})

export const GET = apiHandler(async (req: NextRequest) => {
  const payload = await requireAuth(req)
  requireAdmin(payload)

  const { page, limit } = querySchema.parse(
    Object.fromEntries(new URL(req.url).searchParams),
  )

  const [logs, total] = await Promise.all([
    prisma.loginHistory.findMany({
      include: {
        user: { select: { username: true, fullName: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip:    (page - 1) * limit,
      take:    limit,
    }),
    prisma.loginHistory.count(),
  ])

  return apiSuccess({ logs, total, page, limit })
})
