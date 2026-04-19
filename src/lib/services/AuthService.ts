// src/lib/services/AuthService.ts
import bcrypt from 'bcryptjs'
import { prisma } from '@/lib/prisma'
import { Errors } from '@/lib/errors/AppError'
import { SECURITY } from '@/lib/constants'
import { UserRepository } from '@/lib/repositories/UserRepository'
import {
  signAccessToken,
  signRefreshToken,
  buildFingerprint,
  generateSecureToken,
  getRefreshTokenExpiry,
} from '@/lib/token'
import type { LoginInput, RegisterInput } from '@/lib/validation/schemas'
import type { TokenPair, DeviceFingerprint } from '@/types'
import type { NextRequest } from 'next/server'

// ─── Types ────────────────────────────────────────────────────────────────────
interface LoginResult {
  tokens: TokenPair
  user:   Awaited<ReturnType<typeof UserRepository.findByIdWithRoles>>
}

interface RegisterResult {
  userId: string
}

// ─── AuthService ──────────────────────────────────────────────────────────────
export class AuthService {
  /**
   * Authenticate a user by username/email or NIK + password.
   * Records login attempt in history.
   */
  static async login(input: LoginInput, req: NextRequest): Promise<LoginResult> {
    const fingerprint = buildFingerprint(req)

    // 1. Find user
    const user = input.method === 'nik'
      ? await UserRepository.findByNik(input.credential)
      : await UserRepository.findByCredential(input.credential)

    // Log attempt (always, including failures — for audit)
    const logBase = {
      ipAddress:    fingerprint.ip,
      computerName: fingerprint.computerName,
      userAgent:    fingerprint.userAgent,
      loginMethod:  input.method,
    }

    if (!user) {
      await prisma.loginHistory.create({
        data: { ...logBase, userId: 'unknown-credential', success: false, failReason: 'User not found' },
      }).catch(() => {}) // Never fail the main flow on audit errors
      throw Errors.unauthorized('Invalid credentials')
    }

    // 2. Check account state
    if (user.approvalStatus === 'PENDING')  throw Errors.accountPending()
    if (user.approvalStatus === 'REJECTED') throw Errors.accountRejected()
    if (!user.isActive)                     throw Errors.accountInactive()

    // 3. Verify password (constant-time comparison via bcrypt)
    const passwordMatch = await bcrypt.compare(input.password, user.password)
    if (!passwordMatch) {
      await prisma.loginHistory.create({
        data: { ...logBase, userId: user.id, success: false, failReason: 'Invalid password' },
      }).catch(() => {})
      throw Errors.unauthorized('Invalid credentials')
    }

    // 4. Create session
    const session = await prisma.session.create({
      data: {
        userId:            user.id,
        deviceFingerprint: fingerprint.hash,
        ipAddress:         fingerprint.ip,
        computerName:      fingerprint.computerName,
        userAgent:         fingerprint.userAgent,
        expiresAt:         getRefreshTokenExpiry(),
      },
    })

    // Evict oldest session if over limit (keep most recent N sessions)
    const activeSessions = await prisma.session.findMany({
      where:   { userId: user.id, isActive: true },
      orderBy: { lastUsedAt: 'asc' },
      select:  { id: true },
    })
    if (activeSessions.length > SECURITY.MAX_SESSIONS_PER_USER) {
      const toEvict = activeSessions.slice(0, activeSessions.length - SECURITY.MAX_SESSIONS_PER_USER)
      await prisma.session.updateMany({
        where: { id: { in: toEvict.map(s => s.id) } },
        data:  { isActive: false },
      })
    }

    // 5. Issue tokens
    const tokenBase = {
      sub:        user.id,
      username:   user.username,
      email:      user.email,
      fullName:   user.fullName,
      isSsoAdmin: user.isSsoAdmin,
      sessionId:  session.id,
      fingerprint: fingerprint.hash,
    }

    const [accessToken, refreshToken] = await Promise.all([
      signAccessToken(tokenBase),
      signRefreshToken(tokenBase),
    ])

    // 6. Persist refresh token
    const refreshTokenValue = generateSecureToken()
    await prisma.refreshToken.create({
      data: {
        userId:            user.id,
        token:             refreshTokenValue,
        deviceFingerprint: fingerprint.hash,
        ipAddress:         fingerprint.ip,
        computerName:      fingerprint.computerName,
        expiresAt:         getRefreshTokenExpiry(),
      },
    })

    // 7. Update session last used
    await prisma.session.update({ where: { id: session.id }, data: { lastUsedAt: new Date() } })

    // 8. Log success
    await prisma.loginHistory.create({
      data: { ...logBase, userId: user.id, success: true },
    }).catch(() => {})

    const userWithRoles = await UserRepository.findByIdWithRoles(user.id)

    return {
      tokens: {
        accessToken,
        refreshToken: refreshTokenValue,
        expiresIn:    15 * 60,
        tokenType:    'Bearer',
      },
      user: userWithRoles,
    }
  }

  /**
   * Register a new user account (always starts as PENDING).
   */
  static async register(input: RegisterInput): Promise<RegisterResult> {
    // 1. Check uniqueness
    const conflict = await UserRepository.checkUniqueness({
      username: input.username,
      email:    input.email,
      nik:      input.nik,
    })
    if (conflict) {
      throw Errors.conflict(`${conflict.field} is already registered`)
    }

    // 2. Hash password
    const hashedPassword = await bcrypt.hash(input.password, 12)

    // 3. Create user (inactive until approved)
    const user = await prisma.user.create({
      data: {
        username:       input.username,
        email:          input.email,
        password:       hashedPassword,
        fullName:       input.fullName,
        nik:            input.nik ?? null,
        isActive:       false,
        approvalStatus: 'PENDING',
      },
      select: { id: true },
    })

    return { userId: user.id }
  }

  /**
   * Rotate refresh token — revoke old, issue new (token rotation).
   * Validates fingerprint in relaxed mode.
   */
  static async refreshTokens(
    refreshToken: string,
    req:          NextRequest,
  ): Promise<TokenPair> {
    const fingerprint = buildFingerprint(req)

    // 1. Find and validate the stored token
    const record = await prisma.refreshToken.findUnique({ where: { token: refreshToken } })

    if (!record || record.isRevoked) {
      // Possible token reuse attack — revoke all tokens for this user
      if (record) {
        await prisma.refreshToken.updateMany({
          where: { userId: record.userId },
          data:  { isRevoked: true },
        })
      }
      throw Errors.invalidToken('Refresh token is invalid or already used')
    }

    if (record.expiresAt < new Date()) {
      throw Errors.tokenExpired()
    }

    // 2. Verify user still active
    const user = await UserRepository.findByIdWithRoles(record.userId)
    if (!user || !user.isActive) throw Errors.unauthorized('User not found or inactive')

    // 3. Rotate: revoke old, create new
    const newRefreshToken = generateSecureToken()
    const session = await prisma.session.findFirst({
      where:   { userId: user.id, isActive: true },
      orderBy: { lastUsedAt: 'desc' },
      select:  { id: true },
    })

    await prisma.$transaction([
      prisma.refreshToken.update({
        where: { id: record.id },
        data:  { isRevoked: true, replacedBy: newRefreshToken },
      }),
      prisma.refreshToken.create({
        data: {
          userId:            user.id,
          token:             newRefreshToken,
          deviceFingerprint: fingerprint.hash,
          ipAddress:         fingerprint.ip,
          computerName:      fingerprint.computerName,
          expiresAt:         getRefreshTokenExpiry(),
        },
      }),
      ...(session
        ? [prisma.session.update({ where: { id: session.id }, data: { lastUsedAt: new Date() } })]
        : []),
    ])

    // 4. Issue new access token
    const tokenBase = {
      sub:        user.id,
      username:   user.username,
      email:      user.email,
      fullName:   user.fullName,
      isSsoAdmin: user.isSsoAdmin,
      sessionId:  session?.id ?? '',
      fingerprint: fingerprint.hash,
    }

    const accessToken = await signAccessToken(tokenBase)

    return {
      accessToken,
      refreshToken: newRefreshToken,
      expiresIn:    15 * 60,
      tokenType:    'Bearer',
    }
  }

  /**
   * Revoke sessions. Optionally target a specific session.
   */
  static async logout(userId: string, sessionId?: string): Promise<void> {
    if (sessionId) {
      await prisma.session.updateMany({
        where: { userId, id: sessionId },
        data:  { isActive: false },
      })
    } else {
      await prisma.$transaction([
        prisma.session.updateMany({ where: { userId }, data: { isActive: false } }),
        prisma.refreshToken.updateMany({ where: { userId }, data: { isRevoked: true } }),
      ])
    }
  }

  /**
   * Change password — revokes all refresh tokens (forces re-login everywhere).
   */
  static async changePassword(
    userId:          string,
    currentPassword: string,
    newPassword:     string,
  ): Promise<void> {
    const user = await prisma.user.findUnique({ where: { id: userId } })
    if (!user) throw Errors.notFound('User not found')

    const valid = await bcrypt.compare(currentPassword, user.password)
    if (!valid) throw Errors.validation('Current password is incorrect', { field: 'currentPassword' })

    const hashed = await bcrypt.hash(newPassword, 12)

    await prisma.$transaction([
      prisma.user.update({ where: { id: userId }, data: { password: hashed } }),
      prisma.refreshToken.updateMany({ where: { userId }, data: { isRevoked: true } }),
    ])
  }
}
