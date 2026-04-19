// src/lib/errors/apiHandler.ts
import { NextRequest, NextResponse } from 'next/server'
import { ZodError } from 'zod'
import { AppError } from './AppError'
import { HTTP_STATUS } from '@/lib/constants'

type RouteContext = { params: Record<string, string> }
type ApiHandlerFn = (req: NextRequest, ctx?: RouteContext) => Promise<NextResponse>

export function apiHandler(fn: ApiHandlerFn): ApiHandlerFn {
  return async (req: NextRequest, ctx?: RouteContext) => {
    try {
      return await fn(req, ctx)
    } catch (error) {
      if (error instanceof AppError) {
        return NextResponse.json(error.toJSON(), { status: error.status })
      }
      if (error instanceof ZodError) {
        const appErr = AppError.validation(
          'Validation failed',
          error.errors.map(e => ({ field: e.path.join('.'), message: e.message })),
        )
        return NextResponse.json(appErr.toJSON(), { status: appErr.status })
      }
      console.error('[API Error]', error)
      return NextResponse.json(
        { success: false, error: 'An unexpected error occurred', code: 'INTERNAL_ERROR' },
        { status: HTTP_STATUS.INTERNAL_SERVER_ERROR },
      )
    }
  }
}

export function apiSuccess<T>(data: T, status = HTTP_STATUS.OK, message?: string): NextResponse {
  return NextResponse.json(
    { success: true, ...(message ? { message } : {}), data },
    { status },
  )
}

export function apiMessage(message: string, status = HTTP_STATUS.OK): NextResponse {
  return NextResponse.json({ success: true, message }, { status })
}
