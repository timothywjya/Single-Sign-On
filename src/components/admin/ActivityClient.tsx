'use client'
// src/components/admin/ActivityClient.tsx
import { useState, useEffect, useCallback } from 'react'
import { Activity, CheckCircle2, XCircle, Globe, Monitor, RefreshCw, Loader2 } from 'lucide-react'

interface LogEntry {
  id: string
  userId: string
  user: { username: string; fullName: string; email: string }
  ipAddress?: string
  computerName?: string
  userAgent?: string
  loginMethod: string
  success: boolean
  failReason?: string
  createdAt: string
}

export function ActivityClient() {
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)

  const fetchLogs = useCallback(async () => {
    setLoading(true)
    const res = await fetch('/api/admin/activity')
    const data = await res.json()
    if (data.success) { setLogs(data.data.logs); setTotal(data.data.total) }
    setLoading(false)
  }, [])

  useEffect(() => { fetchLogs() }, [fetchLogs])

  const successRate = total > 0
    ? Math.round((logs.filter(l => l.success).length / logs.length) * 100)
    : 0

  return (
    <div className="animate-fadeInUp">
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.6rem', color: 'var(--text-primary)', marginBottom: 4 }}>
            Activity Log
          </h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-tertiary)' }}>
            {total} total login attempts — {successRate}% success rate
          </p>
        </div>
        <button onClick={fetchLogs} className="btn btn-ghost"><RefreshCw size={15} /></button>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12, marginBottom: 20 }}>
        {[
          { label: 'Total attempts', value: total, color: 'var(--info)' },
          { label: 'Successful', value: logs.filter(l => l.success).length, color: 'var(--success)' },
          { label: 'Failed', value: logs.filter(l => !l.success).length, color: 'var(--danger)' },
          { label: 'Unique IPs', value: new Set(logs.map(l => l.ipAddress).filter(Boolean)).size, color: 'var(--warning)' },
        ].map(s => (
          <div key={s.label} className="card" style={{ padding: '14px 16px' }}>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.5rem', color: s.color }}>{s.value}</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)', marginTop: 2 }}>{s.label}</div>
          </div>
        ))}
      </div>

      <div className="card" style={{ overflow: 'hidden', padding: 0 }}>
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '40px' }}>
            <Loader2 size={24} className="animate-spin" color="var(--text-tertiary)" />
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Method</th>
                <th>Device</th>
                <th>IP Address</th>
                <th>Status</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              {logs.map(log => (
                <tr key={log.id}>
                  <td>
                    <div style={{ fontWeight: 500, color: 'var(--text-primary)', fontSize: '0.875rem' }}>{log.user.fullName}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>@{log.user.username}</div>
                  </td>
                  <td>
                    <span className="badge badge-neutral" style={{ fontSize: '0.7rem', fontFamily: 'var(--font-mono)' }}>
                      {log.loginMethod}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                      <Monitor size={13} />
                      {log.computerName || (log.userAgent?.split('/')[0] || 'Unknown')}
                    </div>
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.78rem', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
                      <Globe size={13} />
                      {log.ipAddress || '—'}
                    </div>
                  </td>
                  <td>
                    {log.success
                      ? <span className="badge badge-success" style={{ fontSize: '0.72rem' }}><CheckCircle2 size={11} style={{ marginRight: 4 }} />Success</span>
                      : (
                        <div>
                          <span className="badge badge-danger" style={{ fontSize: '0.72rem' }}><XCircle size={11} style={{ marginRight: 4 }} />Failed</span>
                          {log.failReason && <div style={{ fontSize: '0.7rem', color: 'var(--danger)', marginTop: 2 }}>{log.failReason}</div>}
                        </div>
                      )
                    }
                  </td>
                  <td style={{ fontSize: '0.78rem', color: 'var(--text-tertiary)', whiteSpace: 'nowrap' }}>
                    {new Date(log.createdAt).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
