// prisma/seed.ts
import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'
import { randomUUID } from 'crypto'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Seeding database...')

  // Create SSO admin user
  const hashedPassword = await bcrypt.hash('Admin@SSO2024!', 12) // SECURITY.BCRYPT_ROUNDS
  const admin = await prisma.user.upsert({
    where: { username: 'admin' },
    update: {},
    create: {
      username: 'admin',
      email: 'admin@sso.local',
      nik: '0000000000000000',
      password: hashedPassword,
      fullName: 'SSO Administrator',
      isActive: true,
      isVerified: true,
      isSsoAdmin: true,
      approvalStatus: 'APPROVED',
    },
  })
  console.log('✅ Admin user created:', admin.username)

  // Create sample applications
  const appA = await prisma.application.upsert({
    where: { slug: 'app-erp' },
    update: {},
    create: {
      name: 'ERP System',
      slug: 'app-erp',
      description: 'Enterprise Resource Planning',
      clientId: randomUUID(),
      clientSecret: await bcrypt.hash('secret-erp-2024', 10),
      redirectUris: ['http://localhost:3001/auth/callback'],
      allowedScopes: ['openid', 'profile', 'email', 'roles'],
      isActive: true,
    },
  })

  const appB = await prisma.application.upsert({
    where: { slug: 'app-crm' },
    update: {},
    create: {
      name: 'CRM System',
      slug: 'app-crm',
      description: 'Customer Relationship Management',
      clientId: randomUUID(),
      clientSecret: await bcrypt.hash('secret-crm-2024', 10),
      redirectUris: ['http://localhost:3002/auth/callback'],
      allowedScopes: ['openid', 'profile', 'email', 'roles'],
      isActive: true,
    },
  })

  const appC = await prisma.application.upsert({
    where: { slug: 'app-hris' },
    update: {},
    create: {
      name: 'HRIS',
      slug: 'app-hris',
      description: 'Human Resource Information System',
      clientId: randomUUID(),
      clientSecret: await bcrypt.hash('secret-hris-2024', 10),
      redirectUris: ['http://localhost:3003/auth/callback'],
      allowedScopes: ['openid', 'profile', 'email', 'roles'],
      isActive: true,
    },
  })

  // Create roles for each app
  const erpAdmin = await prisma.appRole.upsert({
    where: { appId_name: { appId: appA.id, name: 'admin' } },
    update: {},
    create: { appId: appA.id, name: 'admin', label: 'Administrator', permissions: ['read','write','delete','manage'] },
  })
  await prisma.appRole.upsert({
    where: { appId_name: { appId: appA.id, name: 'developer' } },
    update: {},
    create: { appId: appA.id, name: 'developer', label: 'Developer', permissions: ['read','write'] },
  })
  await prisma.appRole.upsert({
    where: { appId_name: { appId: appA.id, name: 'viewer' } },
    update: {},
    create: { appId: appA.id, name: 'viewer', label: 'Viewer', permissions: ['read'] },
  })

  const crmSupervisor = await prisma.appRole.upsert({
    where: { appId_name: { appId: appB.id, name: 'supervisor' } },
    update: {},
    create: { appId: appB.id, name: 'supervisor', label: 'Supervisor', permissions: ['read','write','approve'] },
  })
  await prisma.appRole.upsert({
    where: { appId_name: { appId: appB.id, name: 'sales' } },
    update: {},
    create: { appId: appB.id, name: 'sales', label: 'Sales', permissions: ['read','write'] },
  })

  const hrisManager = await prisma.appRole.upsert({
    where: { appId_name: { appId: appC.id, name: 'manager' } },
    update: {},
    create: { appId: appC.id, name: 'manager', label: 'Manager', permissions: ['read','write','approve','manage'] },
  })
  await prisma.appRole.upsert({
    where: { appId_name: { appId: appC.id, name: 'staff' } },
    update: {},
    create: { appId: appC.id, name: 'staff', label: 'Staff', permissions: ['read'] },
  })

  // Assign admin roles
  await prisma.userAppRole.upsert({
    where: { userId_appId: { userId: admin.id, appId: appA.id } },
    update: {},
    create: { userId: admin.id, appId: appA.id, roleId: erpAdmin.id },
  })
  await prisma.userAppRole.upsert({
    where: { userId_appId: { userId: admin.id, appId: appB.id } },
    update: {},
    create: { userId: admin.id, appId: appB.id, roleId: crmSupervisor.id },
  })
  await prisma.userAppRole.upsert({
    where: { userId_appId: { userId: admin.id, appId: appC.id } },
    update: {},
    create: { userId: admin.id, appId: appC.id, roleId: hrisManager.id },
  })

  // SSO Roles
  await prisma.ssoRole.upsert({
    where: { name: 'super_admin' },
    update: {},
    create: { name: 'super_admin', label: 'Super Admin', permissions: ['*'] },
  })
  await prisma.ssoRole.upsert({
    where: { name: 'user_manager' },
    update: {},
    create: { name: 'user_manager', label: 'User Manager', permissions: ['users:read','users:write','users:approve'] },
  })

  console.log('✅ Seed completed!')
  console.log('📋 Admin credentials:')
  console.log('   Username: admin')
  console.log('   Password: Admin@SSO2024!')
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
