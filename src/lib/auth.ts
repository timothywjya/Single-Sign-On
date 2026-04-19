// src/lib/auth.ts
// Thin facade — all business logic lives in AuthService / UserRepository
import { AuthService }      from './services/AuthService'
import { UserRepository }   from './repositories/UserRepository'
import type { NextRequest }  from 'next/server'

export async function loginUser(payload: any, req: NextRequest) {
  return AuthService.login(payload, req)
}

export async function getUserWithRoles(userId: string) {
  return UserRepository.findByIdWithRoles(userId)
}

export async function logoutUser(userId: string, sessionId?: string) {
  return AuthService.logout(userId, sessionId)
}

export async function refreshAccessToken(refreshToken: string, req: NextRequest) {
  return AuthService.refreshTokens(refreshToken, req)
}
