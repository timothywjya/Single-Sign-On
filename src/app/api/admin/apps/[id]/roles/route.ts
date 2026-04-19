// src/app/api/admin/apps/[id]/roles/route.ts
import { NextRequest } from 'next/server'
import { apiHandler, apiSuccess } from '@/lib/errors/apiHandler'
import { parseBody, createRoleSchema } from '@/lib/validation/schemas'
import { requireAuth, requireAdmin } from '@/lib/guards/routeGuards'
import { AppError } from '@/lib/errors/AppError'
import { prisma } from '@/lib/prisma'
import { HTTP_STATUS } from '@/lib/constants'

export const GET = apiHandler(async (req: NextRequest, ctx) => {
  const payload = await requireAuth(req)
  requireAdmin(payload)

  const appId = ctx?.params?.id
  if (!appId) throw AppError.validation('Missing app ID')

  const roles = await prisma.appRole.findMany({
    where:   { appId },
    orderBy: { name: 'asc' },
  })

  return apiSuccess(roles)
})

export const POST = apiHandler(async (req: NextRequest, ctx) => {
  const payload = await requireAuth(req)
  requireAdmin(payload)

  const appId = ctx?.params?.id
  if (!appId) throw AppError.validation('Missing app ID')

  const app = await prisma.application.findUnique({ where: { id: appId }, select: { id: true } })
  if (!app) throw AppError.notFound('Application')

  const data = parseBody(createRoleSchema, await req.json())

  // Check role name uniqueness within this app
  const existing = await prisma.appRole.findUnique({
    where: { appId_name: { appId, name: data.name } },
    select: { id: true },
  })
  if (existing) throw AppError.conflict(`Role "${data.name}" already exists for this application`)

  const role = await prisma.appRole.create({
    data: { appId, ...data },
  })

  return apiSuccess(role, HTTP_STATUS.CREATED)
})
