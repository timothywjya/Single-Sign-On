'use client'
// src/components/dashboard/DashboardHome.tsx
import { Shield, AppWindow, KeyRound, CheckCircle2, Clock, ExternalLink } from 'lucide-react'

interface AppRole {
  appId: string
  appName: string
  appSlug: string
  roleName: string
  roleLabel: string
  permissions: string[]
}

interface User {
  id: string
  fullName: string
  username: string
  email: string
  isSsoAdmin: boolean
  appRoles: AppRole[]
}

const ROLE_COLORS: Record<string, string> = {
  admin: '#3B8BFF',
  developer: '#8B5CF6',
  supervisor: '#F59E0B',
  manager: '#10B981',
  sales: '#EF4444',
  staff: '#6B7280',
  viewer: '#6B7280',
}

export function DashboardHome({ user }: { user: User }) {
  const greeting = () => {
    const h = new Date().getHours()
    if (h < 12) return 'Good morning'
    if (h < 17) return 'Good afternoon'
    return 'Good evening'
  }

  return (
    <div className="animate-fadeInUp">
      {/* Welcome */}
      <div style={{ marginBottom: 28 }}>
        <div style={{ fontSize: '0.85rem', color: 'var(--text-tertiary)', marginBottom: 4 }}>
          {greeting()},
        </div>
        <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.8rem', color: 'var(--text-primary)', marginBottom: 6 }}>
          {user.fullName}
        </h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem', color: 'var(--text-tertiary)' }}>
            @{user.username}
          </span>
          {user.isSsoAdmin && (
            <span className="badge badge-info">
              <Shield size={11} style={{ marginRight: 4 }} />
              SSO Administrator
            </span>
          )}
          <span className="badge badge-success">
            <CheckCircle2 size={11} style={{ marginRight: 4 }} />
            Active
          </span>
        </div>
      </div>

      {/* Stats row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 14, marginBottom: 28 }}>
        {[
          { label: 'Connected Apps', value: user.appRoles.length, icon: <AppWindow size={18} />, color: 'var(--accent-primary)' },
          { label: 'Active Sessions', value: '1', icon: <KeyRound size={18} />, color: 'var(--success)' },
          { label: 'Permissions', value: user.appRoles.reduce((acc, r) => acc + r.permissions.length, 0), icon: <Shield size={18} />, color: '#8B5CF6' },
        ].map(stat => (
          <div key={stat.label} className="card" style={{ padding: '16px 20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <span style={{ color: stat.color, opacity: 0.8 }}>{stat.icon}</span>
            </div>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.6rem', color: 'var(--text-primary)', lineHeight: 1 }}>
              {stat.value}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-tertiary)', marginTop: 4 }}>
              {stat.label}
            </div>
          </div>
        ))}
      </div>

      {/* App roles — Google-style tiles */}
      <div style={{ marginBottom: 10 }}>
        <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.05rem', color: 'var(--text-primary)', marginBottom: 4 }}>
          Your Applications
        </h2>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-tertiary)', marginBottom: 16 }}>
          You have different roles across these applications. Your SSO token automatically carries the right permissions.
        </p>
      </div>

      {user.appRoles.length === 0 ? (
        <div className="card" style={{ padding: '32px', textAlign: 'center' }}>
          <AppWindow size={32} color="var(--text-tertiary)" style={{ margin: '0 auto 12px' }} />
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            No applications assigned yet. Contact your SSO admin.
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 14 }}>
          {user.appRoles.map(app => {
            const roleColor = ROLE_COLORS[app.roleName] || 'var(--text-tertiary)'
            return (
              <div key={app.appId} className="card" style={{ padding: '20px', position: 'relative', overflow: 'hidden' }}>
                {/* Accent bar */}
                <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: roleColor, opacity: 0.7 }} />

                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 12 }}>
                  <div style={{
                    width: 40, height: 40, borderRadius: 10,
                    background: `${roleColor}18`,
                    border: `1px solid ${roleColor}30`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    <AppWindow size={20} color={roleColor} />
                  </div>
                  <ExternalLink size={14} color="var(--text-tertiary)" />
                </div>

                <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)', marginBottom: 6 }}>
                  {app.appName}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                  <span style={{
                    display: 'inline-flex', alignItems: 'center', gap: 4,
                    padding: '3px 10px', borderRadius: 99,
                    background: `${roleColor}15`,
                    color: roleColor,
                    fontSize: '0.75rem', fontWeight: 600,
                    border: `1px solid ${roleColor}25`,
                  }}>
                    {app.roleLabel}
                  </span>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                  {app.permissions.map(perm => (
                    <span key={perm} style={{
                      padding: '2px 8px',
                      borderRadius: 5,
                      background: 'var(--bg-input)',
                      color: 'var(--text-tertiary)',
                      fontSize: '0.7rem',
                      fontFamily: 'var(--font-mono)',
                      border: '1px solid var(--border-subtle)',
                    }}>
                      {perm}
                    </span>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Info notice */}
      <div style={{
        marginTop: 24, padding: '14px 18px',
        background: 'var(--info-bg)', border: '1px solid var(--border-focus)',
        borderRadius: 10, display: 'flex', alignItems: 'flex-start', gap: 10,
      }}>
        <Clock size={16} color="var(--info)" style={{ marginTop: 1, flexShrink: 0 }} />
        <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
          Your session token refreshes automatically every 15 minutes. Sessions are validated against your device fingerprint for security.
        </div>
      </div>
    </div>
  )
}
