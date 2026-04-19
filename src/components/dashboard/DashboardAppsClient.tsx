'use client'
// src/components/dashboard/DashboardAppsClient.tsx
import { useState } from 'react'
import { AppWindow, ExternalLink, Shield, Copy, CheckCircle2, Search, Info } from 'lucide-react'

interface AppRole {
  appId: string
  appName: string
  appSlug: string
  roleName: string
  roleLabel: string
  permissions: string[]
}

const ROLE_PALETTE: Record<string, { bg: string; text: string; border: string }> = {
  admin:      { bg: '#EFF6FF', text: '#1D4ED8', border: '#BFDBFE' },
  manager:    { bg: '#ECFDF5', text: '#065F46', border: '#A7F3D0' },
  supervisor: { bg: '#FFFBEB', text: '#92400E', border: '#FDE68A' },
  developer:  { bg: '#F5F3FF', text: '#5B21B6', border: '#DDD6FE' },
  sales:      { bg: '#FFF1F2', text: '#9F1239', border: '#FECDD3' },
  staff:      { bg: '#F8FAFC', text: '#475569', border: '#E2E8F0' },
  viewer:     { bg: '#F8FAFC', text: '#475569', border: '#E2E8F0' },
}

function getRoleStyle(roleName: string) {
  return ROLE_PALETTE[roleName] || ROLE_PALETTE.viewer
}

export function DashboardAppsClient({ appRoles }: { appRoles: AppRole[] }) {
  const [search, setSearch] = useState('')
  const [copiedToken, setCopiedToken] = useState(false)

  const filtered = appRoles.filter(a =>
    a.appName.toLowerCase().includes(search.toLowerCase()) ||
    a.roleLabel.toLowerCase().includes(search.toLowerCase())
  )

  const copyBearerToken = async () => {
    // Fetch current token info (access token is in cookie, not JS-accessible)
    // We show the user how to use SSO token programmatically
    const text = `Authorization: Bearer <your_sso_access_token>`
    await navigator.clipboard.writeText(text)
    setCopiedToken(true)
    setTimeout(() => setCopiedToken(false), 2000)
  }

  return (
    <div className="animate-fadeInUp">
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.6rem', color: 'var(--text-primary)', marginBottom: 4 }}>
          My Applications
        </h1>
        <p style={{ fontSize: '0.875rem', color: 'var(--text-tertiary)' }}>
          {appRoles.length} application{appRoles.length !== 1 ? 's' : ''} with SSO access
        </p>
      </div>

      {/* SSO Info Banner */}
      <div style={{
        marginBottom: 20, padding: '14px 18px',
        background: 'var(--info-bg)', border: '1px solid var(--border-focus)',
        borderRadius: 12, display: 'flex', alignItems: 'flex-start', gap: 12,
      }}>
        <Info size={18} color="var(--info)" style={{ marginTop: 1, flexShrink: 0 }} />
        <div>
          <div style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--text-primary)', marginBottom: 4 }}>
            How SSO works with your apps
          </div>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            When you open any of these applications, they will redirect to this SSO portal for authentication.
            After login, your role and permissions are automatically included in the token — no need to login again in each app.
          </div>
        </div>
      </div>

      {/* Search */}
      {appRoles.length > 3 && (
        <div style={{ position: 'relative', marginBottom: 20, maxWidth: 320 }}>
          <Search size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }} />
          <input
            className="input"
            style={{ paddingLeft: 36 }}
            placeholder="Search apps..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      )}

      {appRoles.length === 0 ? (
        <div className="card" style={{ padding: '48px 32px', textAlign: 'center' }}>
          <AppWindow size={40} color="var(--text-tertiary)" style={{ margin: '0 auto 16px', opacity: 0.2 }} />
          <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.1rem', color: 'var(--text-primary)', marginBottom: 8 }}>
            No applications assigned
          </div>
          <div style={{ fontSize: '0.875rem', color: 'var(--text-tertiary)', maxWidth: 320, margin: '0 auto' }}>
            Contact your SSO administrator to get access to applications.
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
          {filtered.map(app => {
            const roleStyle = getRoleStyle(app.roleName)
            return (
              <div key={app.appId} className="card" style={{ padding: 0, overflow: 'hidden' }}>
                {/* Top accent */}
                <div style={{ height: 4, background: `linear-gradient(90deg, ${roleStyle.text}40, ${roleStyle.text}80)` }} />

                <div style={{ padding: '20px' }}>
                  {/* App header */}
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 14 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div style={{
                        width: 44, height: 44, borderRadius: 12,
                        background: `${roleStyle.text}12`,
                        border: `1px solid ${roleStyle.border}`,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                      }}>
                        <AppWindow size={22} color={roleStyle.text} />
                      </div>
                      <div>
                        <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, color: 'var(--text-primary)', fontSize: '1rem' }}>
                          {app.appName}
                        </div>
                        <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--text-tertiary)' }}>
                          {app.appSlug}
                        </div>
                      </div>
                    </div>

                    <button
                      style={{
                        background: 'none', border: 'none', cursor: 'pointer',
                        color: 'var(--text-tertiary)', display: 'flex', padding: 4,
                        borderRadius: 6, transition: 'color 0.15s',
                      }}
                      title="Open app"
                      onMouseEnter={e => (e.currentTarget.style.color = 'var(--accent-primary)')}
                      onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-tertiary)')}
                    >
                      <ExternalLink size={15} />
                    </button>
                  </div>

                  {/* Role badge */}
                  <div style={{ marginBottom: 14 }}>
                    <span style={{
                      display: 'inline-flex', alignItems: 'center', gap: 5,
                      padding: '5px 12px', borderRadius: 99,
                      background: roleStyle.bg,
                      color: roleStyle.text,
                      border: `1px solid ${roleStyle.border}`,
                      fontSize: '0.8rem', fontWeight: 600,
                    }}>
                      <Shield size={12} />
                      {app.roleLabel}
                    </span>
                  </div>

                  {/* Permissions */}
                  <div>
                    <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6 }}>
                      Permissions
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                      {app.permissions.length === 0 ? (
                        <span style={{ fontSize: '0.78rem', color: 'var(--text-tertiary)' }}>No permissions</span>
                      ) : app.permissions.map(perm => (
                        <span key={perm} style={{
                          padding: '2px 8px', borderRadius: 5,
                          background: 'var(--bg-input)',
                          color: 'var(--text-secondary)',
                          fontSize: '0.7rem', fontFamily: 'var(--font-mono)',
                          border: '1px solid var(--border-subtle)',
                        }}>
                          {perm}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Footer */}
                <div style={{
                  padding: '10px 20px',
                  borderTop: '1px solid var(--border-subtle)',
                  background: 'var(--bg-input)',
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>
                    SSO authenticated
                  </span>
                  <div style={{
                    width: 8, height: 8, borderRadius: '50%',
                    background: 'var(--success)',
                    boxShadow: '0 0 6px var(--success)',
                  }} />
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
