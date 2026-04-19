// src/app/dashboard/sessions/page.tsx
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { verifyAccessToken } from '@/lib/token'
import { UserRepository } from '@/lib/repositories/UserRepository'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { SessionsClient } from '@/components/dashboard/SessionsClient'

export default async function SessionsPage() {
  const cookieStore = cookies()
  const token   = cookieStore.get('sso_access_token')?.value
  if (!token) redirect('/login')

  const payload = await verifyAccessToken(token)
  if (!payload) redirect('/login')

  const user = await UserRepository.findByIdWithRoles(payload.sub)
  if (!user) redirect('/login')

  return (
    <DashboardLayout user={user}>
      <SessionsClient currentSessionId={payload.sessionId} />
    </DashboardLayout>
  )
}
