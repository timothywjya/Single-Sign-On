// example-client-app/src/app/dashboard/page.tsx
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { introspectToken } from '@/lib/sso-server-auth'

export default async function DashboardPage() {
  const cookieStore = cookies()
  const accessToken = cookieStore.get('app_access_token')?.value

  if (!accessToken) redirect('/auth/login')

  // Server-side token validation via SSO introspect endpoint
  let user
  try {
    user = await introspectToken(
      accessToken,
      process.env.SSO_ISSUER!,
      process.env.SSO_CLIENT_ID!,
      process.env.SSO_CLIENT_SECRET!,
    )
  } catch {
    redirect('/auth/login')
  }

  return (
    <div style={{ fontFamily: 'system-ui', maxWidth: 700, margin: '60px auto', padding: '0 24px' }}>
      <h1 style={{ fontSize: '1.5rem', marginBottom: 8 }}>My App Dashboard</h1>
      <p style={{ color: '#666', marginBottom: 32 }}>Protected via SSO</p>

      {/* User info card */}
      <div style={{ border: '1px solid #e2e8f0', borderRadius: 12, padding: '20px 24px', marginBottom: 20 }}>
        <h2 style={{ fontSize: '1rem', marginBottom: 12, color: '#334155' }}>SSO Identity</h2>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <tbody>
            {[
              ['User ID',     user.sub],
              ['Name',        user.name],
              ['Email',       user.email],
              ['Username',    user.username],
              ['SSO Admin',   user.sso_admin ? '✅ Yes' : '❌ No'],
            ].map(([label, value]) => (
              <tr key={label as string}>
                <td style={{ padding: '6px 0', fontWeight: 600, color: '#64748b', width: 120, fontSize: '0.875rem' }}>{label}</td>
                <td style={{ padding: '6px 0', color: '#1e293b', fontSize: '0.875rem' }}>{value as string}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Role in THIS app */}
      <div style={{ border: '1px solid #e2e8f0', borderRadius: 12, padding: '20px 24px', marginBottom: 20 }}>
        <h2 style={{ fontSize: '1rem', marginBottom: 12, color: '#334155' }}>Role in This Application</h2>
        {user.role ? (
          <>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '6px 14px', borderRadius: 99, background: '#EFF6FF', color: '#1D4ED8', fontWeight: 600, fontSize: '0.875rem', marginBottom: 12 }}>
              🔐 {user.role_label || user.role}
            </div>
            <div>
              <div style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: 6 }}>Permissions:</div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {user.permissions?.map(p => (
                  <span key={p} style={{ padding: '2px 8px', borderRadius: 5, background: '#f1f5f9', color: '#475569', fontSize: '0.78rem', fontFamily: 'monospace' }}>
                    {p}
                  </span>
                ))}
              </div>
            </div>
          </>
        ) : (
          <p style={{ color: '#94a3b8', fontSize: '0.875rem' }}>No role assigned in this application</p>
        )}
      </div>

      {/* Permission-gated UI example */}
      <div style={{ border: '1px solid #e2e8f0', borderRadius: 12, padding: '20px 24px', marginBottom: 20 }}>
        <h2 style={{ fontSize: '1rem', marginBottom: 12, color: '#334155' }}>Permission-Gated Features</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 10 }}>
          {(['read', 'write', 'delete', 'manage', 'approve'] as const).map(perm => {
            const has = user.sso_admin || user.permissions?.includes(perm)
            return (
              <div key={perm} style={{
                padding: '10px 14px', borderRadius: 8,
                background: has ? '#f0fdf4' : '#fef2f2',
                border: `1px solid ${has ? '#bbf7d0' : '#fecaca'}`,
                fontSize: '0.82rem',
                color: has ? '#166534' : '#991b1b',
                fontFamily: 'monospace',
                display: 'flex', alignItems: 'center', gap: 6,
              }}>
                {has ? '✅' : '🚫'} {perm}
              </div>
            )
          })}
        </div>
      </div>

      <a href="/auth/logout" style={{ display: 'inline-block', padding: '10px 20px', background: '#fee2e2', color: '#991b1b', borderRadius: 8, textDecoration: 'none', fontSize: '0.875rem', fontWeight: 500 }}>
        Sign out
      </a>
    </div>
  )
}
