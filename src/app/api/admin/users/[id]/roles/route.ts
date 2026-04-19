// src/app/api/admin/users/[id]/roles/route.ts
import { NextRequest } from 'next/server'
import { apiHandler, apiMessage } from '@/lib/errors/apiHandler'
import { parseBody, assignRoleSchema } from '@/lib/validation/schemas'
import { requireAuth, requireAdmin } from '@/lib/guards/routeGuards'
import { AppError } from '@/lib/errors/AppError'
import { prisma } from '@/lib/prisma'

export const PUT = apiHandler(async (req: NextRequest, ctx) => {
  const payload  = await requireAuth(req)
  requireAdmin(payload)

  const targetId = ctx?.params?.id
  if (!targetId) throw AppError.validation('Missing user ID')

  const data = parseBody(assignRoleSchema, await req.json())

  // Validate both user and role exist and role belongs to the app
  const [user, app, role] = await Promise.all([
    prisma.user.findUnique({ where: { id: targetId }, select: { id: true } }),
    prisma.application.findUnique({ where: { id: data.appId }, select: { id: true } }),
    prisma.appRole.findUnique({ where: { id: data.roleId }, select: { id: true, appId: true } }),
  ])

  if (!user)                              throw AppError.notFound('User')
  if (!app)                               throw AppError.notFound('Application')
  if (!role)                              throw AppError.notFound('Role')
  if (role.appId !== data.appId)          throw AppError.validation('Role does not belong to specified application')

  await prisma.userAppRole.upsert({
    where:  { userId_appId: { userId: targetId, appId: data.appId } },
    update: { roleId: data.roleId, assignedBy: payload.sub, assignedAt: new Date() },
    create: { userId: targetId, appId: data.appId, roleId: data.roleId, assignedBy: payload.sub },
  })

  return apiMessage('Role assigned successfully')
})

export const DELETE = apiHandler(async (req: NextRequest, ctx) => {
  const payload  = await requireAuth(req)
  requireAdmin(payload)

  const targetId = ctx?.params?.id
  if (!targetId) throw AppError.validation('Missing user ID')

  const { appId } = await req.json()
  if (!appId) throw AppError.validation('appId is required')

  await prisma.userAppRole.deleteMany({
    where: { userId: targetId, appId },
  })

  return apiMessage('Role removed successfully')
})
