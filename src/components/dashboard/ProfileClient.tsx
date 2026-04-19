'use client'
// src/components/dashboard/ProfileClient.tsx
import { useState } from 'react'
import { User, Mail, Hash, Shield, Lock, Eye, EyeOff, CheckCircle2, Loader2, AlertCircle } from 'lucide-react'

interface UserProfile {
  id: string
  username: string
  email: string
  fullName: string
  nik?: string | null
  isSsoAdmin: boolean
  approvalStatus: string
  appRoles: { appName: string; roleLabel: string }[]
}

export function ProfileClient({ user }: { user: UserProfile }) {
  const [showPwForm, setShowPwForm] = useState(false)
  const [pwData, setPwData] = useState({ current: '', next: '', confirm: '' })
  const [showPw, setShowPw] = useState(false)
  const [saving, setSaving] = useState(false)
  const [pwMsg, setPwMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault()
    if (pwData.next !== pwData.confirm) {
      setPwMsg({ type: 'error', text: 'New passwords do not match' })
      return
    }
    if (pwData.next.length < 8) {
      setPwMsg({ type: 'error', text: 'Password must be at least 8 characters' })
      return
    }
    setSaving(true)
    setPwMsg(null)

    const res = await fetch('/api/auth/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword: pwData.current, newPassword: pwData.next }),
    })
    const data = await res.json()
    setSaving(false)

    if (data.success) {
      setPwMsg({ type: 'success', text: 'Password changed successfully' })
      setPwData({ current: '', next: '', confirm: '' })
      setShowPwForm(false)
    } else {
      setPwMsg({ type: 'error', text: data.error || 'Failed to change password' })
    }
  }

  const InfoRow = ({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 0', borderBottom: '1px solid var(--border-subtle)' }}>
      <div style={{
        width: 36, height: 36, borderRadius: 9,
        background: 'var(--bg-input)', border: '1px solid var(--border-subtle)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: 'var(--text-tertiary)', flexShrink: 0,
      }}>
        {icon}
      </div>
      <div>
        <div style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)', marginBottom: 1 }}>{label}</div>
        <div style={{ fontSize: '0.9rem', color: 'var(--text-primary)', fontWeight: 500 }}>{value}</div>
      </div>
    </div>
  )

  return (
    <div className="animate-fadeInUp" style={{ maxWidth: 640 }}>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.6rem', color: 'var(--text-primary)', marginBottom: 4 }}>
          Profile
        </h1>
        <p style={{ fontSize: '0.875rem', color: 'var(--text-tertiary)' }}>
          Your account information and settings
        </p>
      </div>

      {/* Avatar + name */}
      <div className="card" style={{ padding: '24px', marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginBottom: 20 }}>
          <div style={{
            width: 72, height: 72, borderRadius: 18,
            background: 'var(--accent-primary)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.8rem',
            color: 'white', flexShrink: 0,
          }}>
            {user.fullName[0]?.toUpperCase()}
          </div>
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.3rem', color: 'var(--text-primary)' }}>
              {user.fullName}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
              {user.isSsoAdmin && (
                <span className="badge badge-info">
                  <Shield size={11} style={{ marginRight: 4 }} />
                  SSO Admin
                </span>
              )}
              <span className="badge badge-success">
                <CheckCircle2 size={11} style={{ marginRight: 4 }} />
                Active
              </span>
            </div>
          </div>
        </div>

        <InfoRow icon={<User size={16} />} label="Username" value={user.username} />
        <InfoRow icon={<Mail size={16} />} label="Email" value={user.email} />
        {user.nik && (
          <InfoRow icon={<Hash size={16} />} label="NIK" value={`${user.nik.slice(0, 4)}••••••••${user.nik.slice(-4)}`} />
        )}
        <InfoRow icon={<Shield size={16} />} label="SSO Role" value={user.isSsoAdmin ? 'Administrator' : 'User'} />

        {/* App roles summary */}
        {user.appRoles.length > 0 && (
          <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--border-subtle)' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10 }}>
              Application Roles
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {user.appRoles.map((ar, i) => (
                <span key={i} className="badge badge-neutral">
                  {ar.appName}: {ar.roleLabel}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Password section */}
      <div className="card" style={{ padding: '20px 24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: showPwForm ? 16 : 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{
              width: 36, height: 36, borderRadius: 9,
              background: 'var(--bg-input)', border: '1px solid var(--border-subtle)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: 'var(--text-tertiary)',
            }}>
              <Lock size={16} />
            </div>
            <div>
              <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-primary)' }}>Password</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-tertiary)' }}>Last changed: unknown</div>
            </div>
          </div>
          <button
            className="btn btn-ghost"
            style={{ fontSize: '0.82rem', padding: '7px 14px' }}
            onClick={() => { setShowPwForm(f => !f); setPwMsg(null) }}
          >
            {showPwForm ? 'Cancel' : 'Change'}
          </button>
        </div>

        {pwMsg && (
          <div style={{
            marginTop: 12, padding: '10px 14px', borderRadius: 8,
            fontSize: '0.875rem',
            background: pwMsg.type === 'success' ? 'var(--success-bg)' : 'var(--danger-bg)',
            color: pwMsg.type === 'success' ? 'var(--success)' : 'var(--danger)',
            display: 'flex', alignItems: 'center', gap: 8,
          }}>
            {pwMsg.type === 'success' ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
            {pwMsg.text}
          </div>
        )}

        {showPwForm && (
          <form onSubmit={handlePasswordChange} style={{ marginTop: 16 }}>
            {[
              { key: 'current', label: 'Current Password' },
              { key: 'next', label: 'New Password' },
              { key: 'confirm', label: 'Confirm New Password' },
            ].map(field => (
              <div key={field.key} style={{ marginBottom: 12 }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 5 }}>
                  {field.label}
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    className="input"
                    style={{ paddingRight: 42 }}
                    type={showPw ? 'text' : 'password'}
                    value={(pwData as any)[field.key]}
                    onChange={e => setPwData(d => ({ ...d, [field.key]: e.target.value }))}
                    required minLength={field.key !== 'current' ? 8 : 1}
                    autoComplete={field.key === 'current' ? 'current-password' : 'new-password'}
                  />
                  {field.key === 'next' && (
                    <button type="button" onClick={() => setShowPw(s => !s)}
                      style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', display: 'flex', padding: 2 }}>
                      {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  )}
                </div>
              </div>
            ))}
            <button type="submit" className="btn btn-primary" disabled={saving} style={{ marginTop: 4 }}>
              {saving ? <Loader2 size={15} className="animate-spin" /> : <Lock size={15} />}
              Update Password
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
