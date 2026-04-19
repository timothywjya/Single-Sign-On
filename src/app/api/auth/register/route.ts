// src/app/api/auth/register/route.ts
import { NextRequest } from 'next/server'
import { apiHandler, apiMessage } from '@/lib/errors/apiHandler'
import { parseBody, registerSchema } from '@/lib/validation/schemas'
import { limitRegister } from '@/lib/security/rateLimiter'
import { HTTP_STATUS } from '@/lib/constants'
import { AuthService } from '@/lib/services/AuthService'

export const POST = apiHandler(async (req: NextRequest) => {
  limitRegister(req)

  const data = parseBody(registerSchema, await req.json())
  await AuthService.register(data)

  return apiMessage(
    'Registration submitted. Your account is pending admin approval.',
    HTTP_STATUS.CREATED,
  )
})
