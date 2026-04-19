// src/app/api/admin/apps/route.ts
import { NextRequest } from 'next/server'
import { apiHandler, apiSuccess } from '@/lib/errors/apiHandler'
import { parseBody, createAppSchema } from '@/lib/validation/schemas'
import { requireAuth, requireAdmin } from '@/lib/guards/routeGuards'
import { AppError } from '@/lib/errors/AppError'
import { ApplicationRepository } from '@/lib/repositories/ApplicationRepository'
import { prisma } from '@/lib/prisma'
import { HTTP_STATUS } from '@/lib/constants'

export const GET = apiHandler(async (req: NextRequest) => {
  const payload = await requireAuth(req)
  requireAdmin(payload)

  const apps = await ApplicationRepository.listAll()
  return apiSuccess(apps)
})

export const POST = apiHandler(async (req: NextRequest) => {
  const payload = await requireAuth(req)
  requireAdmin(payload)

  const data = parseBody(createAppSchema, await req.json())

  // Check slug uniqueness
  const existing = await prisma.application.findUnique({
    where:  { slug: data.slug },
    select: { id: true },
  })
  if (existing) throw AppError.conflict('An application with this slug already exists')

  const app = await ApplicationRepository.create(data)

  return apiSuccess(
    app,
    HTTP_STATUS.CREATED,
    'Application created. Save the client secret — it will not be shown again.',
  )
})
