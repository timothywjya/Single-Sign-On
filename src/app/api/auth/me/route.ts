// src/app/api/auth/me/route.ts
import { NextRequest } from 'next/server'
import { apiHandler, apiSuccess } from '@/lib/errors/apiHandler'
import { requireAuth } from '@/lib/guards/routeGuards'
import { AppError } from '@/lib/errors/AppError'
import { UserRepository } from '@/lib/repositories/UserRepository'

export const GET = apiHandler(async (req: NextRequest) => {
  const payload = await requireAuth(req)
  const user    = await UserRepository.findByIdWithRoles(payload.sub)
  if (!user) throw AppError.notFound('User')
  return apiSuccess(user)
})
