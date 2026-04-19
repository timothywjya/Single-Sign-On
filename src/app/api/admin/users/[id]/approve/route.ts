// src/app/api/admin/users/[id]/approve/route.ts
import { NextRequest } from 'next/server'
import { apiHandler, apiMessage } from '@/lib/errors/apiHandler'
import { parseBody, approvalSchema } from '@/lib/validation/schemas'
import { requireAuth, requireAdmin } from '@/lib/guards/routeGuards'
import { AppError } from '@/lib/errors/AppError'
import { UserRepository } from '@/lib/repositories/UserRepository'

export const POST = apiHandler(async (req: NextRequest, ctx) => {
  const payload = await requireAuth(req)
  requireAdmin(payload)

  const targetId = ctx?.params?.id
  if (!targetId) throw AppError.validation('Missing user ID')

  const data = parseBody(approvalSchema, await req.json())

  // Prevent an admin from approving/rejecting their own account
  if (targetId === payload.sub) {
    throw AppError.forbidden('You cannot modify your own approval status')
  }

  const targetUser = await UserRepository.findById(targetId)
  if (!targetUser) throw AppError.notFound('User')

  if (data.action === 'approve' && targetUser.approvalStatus === 'APPROVED') {
    throw AppError.conflict('User is already approved')
  }

  await UserRepository.setApproval(targetId, data.action, payload.sub, data.reason)

  return apiMessage(`User ${data.action === 'approve' ? 'approved' : 'rejected'} successfully`)
})
