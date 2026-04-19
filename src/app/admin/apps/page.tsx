import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { verifyAccessToken } from '@/lib/token'
import { UserRepository } from '@/lib/repositories/UserRepository'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { AdminAppsClientV2 } from '@/components/admin/AdminAppsClientV2'

export default async function AdminAppsPage() {
  const cookieStore = cookies()
  const token = cookieStore.get('sso_access_token')?.value
  if (!token) redirect('/login')
  const payload = await verifyAccessToken(token)
  if (!payload?.isSsoAdmin) redirect('/dashboard')
  const user = await UserRepository.findByIdWithRoles(payload.sub)
  if (!user) redirect('/login')
  return <DashboardLayout user={user}><AdminAppsClientV2 /></DashboardLayout>
}
