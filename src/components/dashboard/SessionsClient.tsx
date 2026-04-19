'use client'
// src/components/dashboard/SessionsClient.tsx
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Monitor, Smartphone, Globe, LogOut, Shield, Loader2, RefreshCw, AlertTriangle } from 'lucide-react'

interface SessionRecord {
  id: string
  ipAddress?: string
  computerName?: string
  userAgent?: string
  createdAt: string
  lastUsedAt: string
  expiresAt: string
}

function deviceIcon(userAgent?: string) {
  if (!userAgent) return <Monitor size={18} />
  const ua = userAgent.toLowerCase()
  if (ua.includes('mobile') || ua.includes('android') || ua.includes('iphone')) return <Smartphone size={18} />
  return <Monitor size={18} />
}

function browserName(userAgent?: string) {
  if (!userAgent) return 'Unknown browser'
  if (userAgent.includes('Chrome')) return 'Chrome'
  if (userAgent.includes('Firefox')) return 'Firefox'
  if (userAgent.includes('Safari')) return 'Safari'
  if (userAgent.includes('Edge')) return 'Edge'
  return userAgent.split('/')[0] || 'Unknown'
}

export function SessionsClient({ currentSessionId }: { currentSessionId: string }) {
  const router = useRouter()
  const [sessions, setSessions] = useState<SessionRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [revoking, setRevoking] = useState<string | null>(null)

  const fetchSessions = async () => {
    setLoading(true)
    const res = await fetch('/api/auth/sessions')
    const data = await res.json()
    if (data.success) setSessions(data.data)
    setLoading(false)
  }

  useEffect(() => { fetchSessions() }, [])

  const revokeSession = async (sessionId: string) => {
    const isCurrent = sessionId === currentSessionId
    if (isCurrent && !confirm('This will log you out. Continue?')) return
    setRevoking(sessionId)
    await fetch('/api/auth/sessions', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId }),
    })
    if (isCurrent) {
      await fetch('/api/auth/logout', { method: 'POST' })
      router.push('/login')
    } else {
      await fetchSessions()
    }
    setRevoking(null)
  }

  const revokeAll = async () => {
    if (!confirm('This will end ALL sessions including this one. You will be logged out.')) return
    setRevoking('all')
    await fetch('/api/auth/sessions', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ revokeAll: true }),
    })
    await fetch('/api/auth/logout', { method: 'POST' })
    router.push('/login')
  }

  return (
    <div className="animate-fadeInUp">
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.6rem', color: 'var(--text-primary)', marginBottom: 4 }}>
            Active Sessions
          </h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-tertiary)' }}>
            Manage all devices and sessions where you're signed in
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={fetchSessions} className="btn btn-ghost">
            <RefreshCw size={15} />
          </button>
          {sessions.length > 1 && (
            <button onClick={revokeAll} className="btn btn-danger" disabled={revoking === 'all'}>
              {revoking === 'all' ? <Loader2 size={15} className="animate-spin" /> : <LogOut size={15} />}
              Sign out all
            </button>
          )}
        </div>
      </div>

      {/* Security notice */}
      <div style={{
        marginBottom: 20, padding: '12px 16px',
        background: 'var(--warning-bg)', borderRadius: 10,
        border: '1px solid rgba(217,119,6,0.2)',
        display: 'flex', gap: 10, alignItems: 'flex-start',
      }}>
        <AlertTriangle size={16} color="var(--warning)" style={{ marginTop: 1, flexShrink: 0 }} />
        <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
          If you see an unfamiliar session, sign out of it immediately and change your password.
        </div>
      </div>

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '40px' }}>
          <Loader2 size={24} className="animate-spin" color="var(--text-tertiary)" />
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {sessions.map(session => {
            const isCurrent = session.id === currentSessionId
            return (
              <div key={session.id} className="card" style={{
                padding: '18px 20px',
                display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap',
                borderColor: isCurrent ? 'var(--border-focus)' : undefined,
              }}>
                {/* Device icon */}
                <div style={{
                  width: 44, height: 44, borderRadius: 10,
                  background: isCurrent ? 'var(--accent-subtle)' : 'var(--bg-input)',
                  border: `1px solid ${isCurrent ? 'var(--border-focus)' : 'var(--border-subtle)'}`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: isCurrent ? 'var(--accent-primary)' : 'var(--text-tertiary)',
                  flexShrink: 0,
                }}>
                  {deviceIcon(session.userAgent)}
                </div>

                {/* Info */}
                <div style={{ flex: 1, minWidth: 200 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
                    <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.9rem' }}>
                      {session.computerName || browserName(session.userAgent)}
                    </span>
                    {isCurrent && <span className="badge badge-success" style={{ fontSize: '0.7rem' }}>Current</span>}
                  </div>
                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.78rem', color: 'var(--text-tertiary)' }}>
                      <Globe size={12} />
                      {session.ipAddress || 'Unknown IP'}
                    </span>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-tertiary)' }}>
                      Last active: {new Date(session.lastUsedAt).toLocaleString('id-ID')}
                    </span>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-tertiary)' }}>
                      Signed in: {new Date(session.createdAt).toLocaleString('id-ID')}
                    </span>
                  </div>
                </div>

                {/* Action */}
                <button
                  className={isCurrent ? 'btn btn-ghost' : 'btn btn-danger'}
                  style={{ fontSize: '0.82rem', padding: '7px 14px', whiteSpace: 'nowrap' }}
                  disabled={revoking === session.id}
                  onClick={() => revokeSession(session.id)}
                >
                  {revoking === session.id
                    ? <Loader2 size={13} className="animate-spin" />
                    : <LogOut size={13} />
                  }
                  {isCurrent ? 'Sign out' : 'Revoke'}
                </button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
