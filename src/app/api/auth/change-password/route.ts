// src/app/api/auth/change-password/route.ts
import { NextRequest } from 'next/server'
import { apiHandler, apiMessage } from '@/lib/errors/apiHandler'
import { parseBody, changePasswordSchema } from '@/lib/validation/schemas'
import { requireAuth } from '@/lib/guards/routeGuards'
import { limitPasswordChange } from '@/lib/security/rateLimiter'
import { AuthService } from '@/lib/services/AuthService'

export const POST = apiHandler(async (req: NextRequest) => {
  const payload = await requireAuth(req)

  limitPasswordChange(payload.sub)

  const data = parseBody(changePasswordSchema, await req.json())
  await AuthService.changePassword(payload.sub, data.currentPassword, data.newPassword)

  return apiMessage('Password updated. All other sessions have been signed out.')
})
