// src/lib/repositories/UserRepository.ts
import { prisma } from '@/lib/prisma'
import { Errors } from '@/lib/errors/AppError'
import { type User, type Prisma } from '@prisma/client'

export type SafeUser = Omit<User, 'password'>

export type UserWithRoles = SafeUser & {
  appRoles: {
    appId:       string
    appName:     string
    appSlug:     string
    roleName:    string
    roleLabel:   string
    permissions: string[]
  }[]
}

const SAFE_SELECT = {
  id:             true,
  username:       true,
  email:          true,
  nik:            true,
  fullName:       true,
  avatar:         true,
  isActive:       true,
  isVerified:     true,
  isSsoAdmin:     true,
  approvalStatus: true,
  approvedBy:     true,
  approvedAt:     true,
  rejectionReason:true,
  createdAt:      true,
  updatedAt:      true,
} satisfies Prisma.UserSelect

export class UserRepository {
  /** Find by username or email (for login) */
  static async findByCredential(credential: string): Promise<User | null> {
    return prisma.user.findFirst({
      where: {
        OR: [
          { username: { equals: credential, mode: 'insensitive' } },
          { email:    { equals: credential, mode: 'insensitive' } },
        ],
      },
    })
  }

  /** Find by NIK (for NIK login) */
  static async findByNik(nik: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { nik } })
  }

  /** Find by ID — safe fields only */
  static async findById(id: string): Promise<SafeUser | null> {
    return prisma.user.findUnique({
      where:  { id },
      select: SAFE_SELECT,
    })
  }

  /** Find by ID with all app roles */
  static async findByIdWithRoles(id: string): Promise<UserWithRoles | null> {
    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        ...SAFE_SELECT,
        appRoles: {
          include: {
            application: { select: { id: true, name: true, slug: true } },
            role:        { select: { name: true, label: true, permissions: true } },
          },
        },
      },
    })

    if (!user) return null

    const { appRoles, ...rest } = user
    return {
      ...rest,
      appRoles: appRoles.map(ar => ({
        appId:       ar.appId,
        appName:     ar.application.name,
        appSlug:     ar.application.slug,
        roleName:    ar.role.name,
        roleLabel:   ar.role.label,
        permissions: ar.role.permissions,
      })),
    }
  }

  /** Check uniqueness before registration */
  static async checkUniqueness(data: {
    username: string
    email:    string
    nik?:     string
  }): Promise<{ field: string } | null> {
    const existing = await prisma.user.findFirst({
      where: {
        OR: [
          { username: { equals: data.username, mode: 'insensitive' } },
          { email:    { equals: data.email,    mode: 'insensitive' } },
          ...(data.nik ? [{ nik: data.nik }] : []),
        ],
      },
      select: { username: true, email: true, nik: true },
    })

    if (!existing) return null
    if (existing.username.toLowerCase() === data.username.toLowerCase()) return { field: 'Username' }
    if (existing.email.toLowerCase()    === data.email.toLowerCase())    return { field: 'Email' }
    if (data.nik && existing.nik === data.nik)                           return { field: 'NIK' }
    return null
  }

  /** Paginated list for admin */
  static async listForAdmin(opts: {
    status?: 'PENDING' | 'APPROVED' | 'REJECTED'
    search?: string
    page:    number
    limit:   number
  }) {
    const where: Prisma.UserWhereInput = {
      ...(opts.status && { approvalStatus: opts.status }),
      ...(opts.search && {
        OR: [
          { username: { contains: opts.search, mode: 'insensitive' } },
          { email:    { contains: opts.search, mode: 'insensitive' } },
          { fullName: { contains: opts.search, mode: 'insensitive' } },
        ],
      }),
    }

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: {
          ...SAFE_SELECT,
          appRoles: {
            include: {
              application: { select: { name: true, slug: true } },
              role:        { select: { name: true, label: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip:  (opts.page - 1) * opts.limit,
        take:  opts.limit,
      }),
      prisma.user.count({ where }),
    ])

    return { users, total, page: opts.page, limit: opts.limit }
  }

  /** Approve or reject a registration */
  static async setApproval(id: string, action: 'approve' | 'reject', adminId: string, reason?: string) {
    return prisma.user.update({
      where: { id },
      data: {
        approvalStatus:  action === 'approve' ? 'APPROVED' : 'REJECTED',
        isActive:        action === 'approve',
        approvedBy:      adminId,
        approvedAt:      new Date(),
        rejectionReason: action === 'reject' ? (reason ?? null) : null,
      },
      select: SAFE_SELECT,
    })
  }

  /** Update password */
  static async updatePassword(id: string, hashedPassword: string) {
    return prisma.user.update({
      where: { id },
      data:  { password: hashedPassword },
    })
  }
}
