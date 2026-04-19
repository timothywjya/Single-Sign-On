// src/app/api/admin/users/route.ts
import { NextRequest } from 'next/server'
import { z } from 'zod'
import { apiHandler, apiSuccess } from '@/lib/errors/apiHandler'
import { requireAuth, requireAdmin } from '@/lib/guards/routeGuards'
import { UserRepository } from '@/lib/repositories/UserRepository'

const querySchema = z.object({
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED']).optional(),
  search: z.string().max(100).optional(),
  page:   z.coerce.number().int().min(1).default(1),
  limit:  z.coerce.number().int().min(1).max(100).default(20),
})

export const GET = apiHandler(async (req: NextRequest) => {
  const payload = await requireAuth(req)
  requireAdmin(payload)

  const raw    = Object.fromEntries(new URL(req.url).searchParams)
  const query  = querySchema.parse(raw)
  const result = await UserRepository.listForAdmin(query)

  return apiSuccess(result)
})
