// src/lib/repositories/ApplicationRepository.ts
import { prisma } from '@/lib/prisma'
import { Errors } from '@/lib/errors/AppError'
import { type Application, type Prisma } from '@prisma/client'
import { randomUUID } from 'crypto'
import bcrypt from 'bcryptjs'

export type SafeApp = Omit<Application, 'clientSecret'>

export class ApplicationRepository {
  static async findByClientId(clientId: string): Promise<Application | null> {
    return prisma.application.findUnique({ where: { clientId } })
  }

  static async findByIdSafe(id: string): Promise<SafeApp | null> {
    const app = await prisma.application.findUnique({
      where: { id },
      include: {
        roles:       true,
        userAppRoles: {
          include: {
            user: { select: { id: true, username: true, fullName: true, email: true } },
            role: true,
          },
        },
        _count: { select: { userAppRoles: true } },
      },
    })
    if (!app) return null
    const { clientSecret: _, ...safe } = app
    return safe
  }

  static async listAll() {
    const apps = await prisma.application.findMany({
      include: {
        roles: { select: { id: true, name: true, label: true } },
        _count: { select: { userAppRoles: true } },
      },
      orderBy: { name: 'asc' },
    })
    return apps.map(({ clientSecret: _, ...app }) => app)
  }

  static async create(data: {
    name:          string
    slug:          string
    description?:  string
    redirectUris:  string[]
    allowedScopes: string[]
    nikLoginUrl?:  string
    logoUrl?:      string
  }): Promise<SafeApp & { rawSecret: string }> {
    const clientId  = randomUUID()
    const rawSecret = `${randomUUID()}-${randomUUID()}`
    const hashed    = await bcrypt.hash(rawSecret, 10)

    const app = await prisma.application.create({
      data: { ...data, clientId, clientSecret: hashed },
    })

    const { clientSecret: _, ...safe } = app
    return { ...safe, rawSecret }
  }

  static async rotateSecret(id: string): Promise<string> {
    const rawSecret = `${randomUUID()}-${randomUUID()}`
    const hashed    = await bcrypt.hash(rawSecret, 10)
    await prisma.application.update({ where: { id }, data: { clientSecret: hashed } })
    return rawSecret
  }

  static async toggleActive(id: string): Promise<boolean> {
    const app = await prisma.application.findUnique({ where: { id }, select: { isActive: true } })
    if (!app) throw Errors.notFound('Application not found')
    await prisma.application.update({ where: { id }, data: { isActive: !app.isActive } })
    return !app.isActive
  }

  static async delete(id: string): Promise<void> {
    await prisma.application.delete({ where: { id } })
  }

  /** Validate that a redirect_uri is registered for a client */
  static validateRedirectUri(app: Application, redirectUri: string): void {
    if (!app.redirectUris.includes(redirectUri)) {
      throw Errors.validation('redirect_uri is not registered for this client')
    }
  }
}

  static async update(id: string, data: Partial<{
    name: string; description: string; redirectUris: string[];
    allowedScopes: string[]; nikLoginUrl: string | null;
  }>) {
    const { clientSecret: _, ...safe } = await prisma.application.update({ where: { id }, data })
    return safe
  }

  static async findBySlug(slug: string) {
    return prisma.application.findUnique({ where: { slug } })
  }
