// src/app/dashboard/apps/page.tsx
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { verifyAccessToken } from '@/lib/token'
import { UserRepository } from '@/lib/repositories/UserRepository'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { DashboardAppsClient } from '@/components/dashboard/DashboardAppsClient'

export default async function AppsPage() {
  const cookieStore = cookies()
  const token   = cookieStore.get('sso_access_token')?.value
  if (!token) redirect('/login')

  const payload = await verifyAccessToken(token)
  if (!payload) redirect('/login')

  const user = await UserRepository.findByIdWithRoles(payload.sub)
  if (!user) redirect('/login')

  return (
    <DashboardLayout user={user}>
      <DashboardAppsClient appRoles={user.appRoles} />
    </DashboardLayout>
  )
}
