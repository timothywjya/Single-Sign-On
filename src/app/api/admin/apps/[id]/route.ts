// src/app/api/admin/apps/[id]/route.ts
import { NextRequest } from 'next/server'
import { z } from 'zod'
import { apiHandler, apiSuccess, apiMessage } from '@/lib/errors/apiHandler'
import { requireAuth, requireAdmin } from '@/lib/guards/routeGuards'
import { AppError } from '@/lib/errors/AppError'
import { ApplicationRepository } from '@/lib/repositories/ApplicationRepository'

const patchSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('rotate_secret') }),
  z.object({ action: z.literal('toggle_active') }),
  z.object({
    action:        z.literal('update'),
    name:          z.string().min(2).optional(),
    description:   z.string().optional(),
    redirectUris:  z.array(z.string().url()).optional(),
    allowedScopes: z.array(z.string()).optional(),
    nikLoginUrl:   z.string().url().optional().nullable(),
  }),
])

export const GET = apiHandler(async (req: NextRequest, ctx) => {
  const payload = await requireAuth(req)
  requireAdmin(payload)

  const id  = ctx?.params?.id
  if (!id) throw AppError.validation('Missing app ID')

  const app = await ApplicationRepository.findByIdSafe(id)
  if (!app) throw AppError.notFound('Application')

  return apiSuccess(app)
})

export const PATCH = apiHandler(async (req: NextRequest, ctx) => {
  const payload = await requireAuth(req)
  requireAdmin(payload)

  const id = ctx?.params?.id
  if (!id) throw AppError.validation('Missing app ID')

  const data = patchSchema.parse(await req.json())

  if (data.action === 'rotate_secret') {
    const newSecret = await ApplicationRepository.rotateSecret(id)
    return apiSuccess(
      { clientSecret: newSecret },
      200,
      'Secret rotated. Save it now — it will not be shown again.',
    )
  }

  if (data.action === 'toggle_active') {
    const isActive = await ApplicationRepository.toggleActive(id)
    return apiMessage(`Application ${isActive ? 'activated' : 'deactivated'}`)
  }

  // General field update
  const { action: _, ...updates } = data
  await ApplicationRepository.update(id, updates)
  return apiMessage('Application updated')
})

export const DELETE = apiHandler(async (req: NextRequest, ctx) => {
  const payload = await requireAuth(req)
  requireAdmin(payload)

  const id = ctx?.params?.id
  if (!id) throw AppError.validation('Missing app ID')

  const app = await ApplicationRepository.findByIdSafe(id)
  if (!app) throw AppError.notFound('Application')

  await ApplicationRepository.delete(id)
  return apiMessage('Application deleted')
})
