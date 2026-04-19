// src/app/api/oauth/app-info/route.ts
import { NextRequest } from 'next/server'
import { apiHandler, apiSuccess } from '@/lib/errors/apiHandler'
import { AppError } from '@/lib/errors/AppError'
import { ApplicationRepository } from '@/lib/repositories/ApplicationRepository'
import { checkRateLimit, getClientIp } from '@/lib/guards/security'
import { SECURITY } from '@/lib/constants'

export const GET = apiHandler(async (req: NextRequest) => {
  const ip       = getClientIp(req)
  checkRateLimit(`app-info:${ip}`, SECURITY.RATE_LIMIT.API)

  const clientId = req.nextUrl.searchParams.get('client_id')
  if (!clientId) throw AppError.validation('client_id is required')

  const app = await ApplicationRepository.findByClientId(clientId)
  if (!app?.isActive) throw AppError.notFound('Application')

  // Only expose safe public fields
  return apiSuccess({
    name:          app.name,
    slug:          app.slug,
    description:   app.description,
    logoUrl:       app.logoUrl,
    allowedScopes: app.allowedScopes,
  })
})
