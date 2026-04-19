'use client'
// src/components/admin/AdminUsersClient.tsx
import { useState, useEffect, useCallback } from 'react'
import { Users, Search, CheckCircle2, XCircle, Clock, Shield, ChevronDown, Loader2, RefreshCw } from 'lucide-react'

type Status = 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'

interface UserRecord {
  id: string
  username: string
  email: string
  fullName: string
  nik?: string
  isActive: boolean
  isSsoAdmin: boolean
  approvalStatus: string
  createdAt: string
  appRoles: {
    application: { name: string; slug: string }
    role: { name: string; label: string }
  }[]
}

export function AdminUsersClient() {
  const [users, setUsers] = useState<UserRecord[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState<Status>('ALL')
  const [search, setSearch] = useState('')
  const [actionLoading, setActionLoading] = useState<string | null>(null)

  const fetchUsers = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams()
    if (statusFilter !== 'ALL') params.set('status', statusFilter)
    if (search) params.set('search', search)
    const res = await fetch(`/api/admin/users?${params}`)
    const data = await res.json()
    if (data.success) {
      setUsers(data.data.users)
      setTotal(data.data.total)
    }
    setLoading(false)
  }, [statusFilter, search])

  useEffect(() => {
    const t = setTimeout(fetchUsers, search ? 400 : 0)
    return () => clearTimeout(t)
  }, [fetchUsers, search])

  const handleApproval = async (userId: string, action: 'approve' | 'reject') => {
    setActionLoading(userId + action)
    const reason = action === 'reject' ? window.prompt('Rejection reason (optional):') || '' : ''
    await fetch(`/api/admin/users/${userId}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, reason }),
    })
    await fetchUsers()
    setActionLoading(null)
  }

  const statusBadge = (status: string) => {
    if (status === 'APPROVED') return <span className="badge badge-success"><CheckCircle2 size={11} style={{ marginRight: 4 }} />Approved</span>
    if (status === 'PENDING')  return <span className="badge badge-warning"><Clock size={11} style={{ marginRight: 4 }} />Pending</span>
    if (status === 'REJECTED') return <span className="badge badge-danger"><XCircle size={11} style={{ marginRight: 4 }} />Rejected</span>
    return null
  }

  return (
    <div className="animate-fadeInUp">
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.6rem', color: 'var(--text-primary)', marginBottom: 4 }}>
            User Management
          </h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-tertiary)' }}>
            {total} total users — approve registrations and assign app roles
          </p>
        </div>
        <button onClick={fetchUsers} className="btn btn-ghost" style={{ gap: 6 }}>
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 20, flexWrap: 'wrap' }}>
        {/* Search */}
        <div style={{ position: 'relative', flex: 1, minWidth: 200 }}>
          <Search size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }} />
          <input
            className="input"
            style={{ paddingLeft: 36 }}
            placeholder="Search users..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        {/* Status filter */}
        <div style={{ display: 'flex', gap: 6 }}>
          {(['ALL', 'PENDING', 'APPROVED', 'REJECTED'] as Status[]).map(s => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              style={{
                padding: '8px 14px',
                borderRadius: 8, border: '1px solid',
                borderColor: statusFilter === s ? 'var(--accent-primary)' : 'var(--border-default)',
                background: statusFilter === s ? 'var(--accent-subtle)' : 'var(--bg-input)',
                color: statusFilter === s ? 'var(--accent-primary)' : 'var(--text-secondary)',
                cursor: 'pointer', fontSize: '0.82rem', fontWeight: 500,
                transition: 'all 0.15s',
              }}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="card" style={{ overflow: 'hidden', padding: 0 }}>
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '40px', color: 'var(--text-tertiary)' }}>
            <Loader2 size={24} className="animate-spin" />
          </div>
        ) : users.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-tertiary)' }}>
            <Users size={32} style={{ margin: '0 auto 12px', opacity: 0.3 }} />
            <div>No users found</div>
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Status</th>
                <th>App Roles</th>
                <th>Joined</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map(user => (
                <tr key={user.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div style={{
                        width: 34, height: 34, borderRadius: 8,
                        background: 'var(--accent-primary)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        color: 'white', fontWeight: 700, fontSize: '0.85rem',
                        flexShrink: 0,
                      }}>
                        {user.fullName[0]?.toUpperCase()}
                      </div>
                      <div>
                        <div style={{ fontWeight: 500, color: 'var(--text-primary)', fontSize: '0.875rem' }}>
                          {user.fullName}
                          {user.isSsoAdmin && <Shield size={12} color="var(--accent-primary)" style={{ marginLeft: 6, display: 'inline' }} />}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-tertiary)' }}>
                          {user.email}
                          {user.nik && <span style={{ marginLeft: 6, fontFamily: 'var(--font-mono)' }}>· NIK {user.nik.slice(0, 6)}***</span>}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td>{statusBadge(user.approvalStatus)}</td>
                  <td>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                      {user.appRoles.length === 0
                        ? <span style={{ color: 'var(--text-tertiary)', fontSize: '0.8rem' }}>None</span>
                        : user.appRoles.map((ar, i) => (
                          <span key={i} className="badge badge-neutral" style={{ fontSize: '0.72rem' }}>
                            {ar.application.name}: {ar.role.label}
                          </span>
                        ))
                      }
                    </div>
                  </td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--text-tertiary)', whiteSpace: 'nowrap' }}>
                    {new Date(user.createdAt).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {user.approvalStatus === 'PENDING' && (
                        <>
                          <button
                            className="btn btn-secondary"
                            style={{ padding: '6px 12px', fontSize: '0.78rem' }}
                            disabled={actionLoading === user.id + 'approve'}
                            onClick={() => handleApproval(user.id, 'approve')}
                          >
                            {actionLoading === user.id + 'approve'
                              ? <Loader2 size={12} className="animate-spin" />
                              : <CheckCircle2 size={13} />}
                            Approve
                          </button>
                          <button
                            className="btn btn-danger"
                            style={{ padding: '6px 12px', fontSize: '0.78rem' }}
                            disabled={actionLoading === user.id + 'reject'}
                            onClick={() => handleApproval(user.id, 'reject')}
                          >
                            {actionLoading === user.id + 'reject'
                              ? <Loader2 size={12} className="animate-spin" />
                              : <XCircle size={13} />}
                            Reject
                          </button>
                        </>
                      )}
                      {user.approvalStatus === 'APPROVED' && (
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-tertiary)' }}>Active</span>
                      )}
                    </div>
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
