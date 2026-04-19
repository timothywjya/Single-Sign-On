'use client'
// src/components/admin/AdminRolesClient.tsx
import { useState, useEffect, useCallback } from 'react'
import { Shield, Plus, Loader2, RefreshCw, X, ChevronRight, AppWindow } from 'lucide-react'

interface AppRole {
  id: string
  name: string
  label: string
  description?: string
  permissions: string[]
}

interface AppWithRoles {
  id: string
  name: string
  slug: string
  roles: AppRole[]
}

const PERMISSION_SUGGESTIONS = ['read', 'write', 'delete', 'manage', 'approve', 'export', 'import', 'admin']
const ROLE_SUGGESTIONS = ['admin', 'manager', 'supervisor', 'developer', 'staff', 'viewer', 'sales', 'finance']

export function AdminRolesClient() {
  const [apps, setApps] = useState<AppWithRoles[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedApp, setSelectedApp] = useState<AppWithRoles | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [form, setForm] = useState({ name: '', label: '', description: '', permissions: [] as string[] })

  const fetchApps = useCallback(async () => {
    setLoading(true)
    const res = await fetch('/api/admin/apps')
    const data = await res.json()
    if (data.success) {
      setApps(data.data)
      if (data.data.length > 0 && !selectedApp) setSelectedApp(data.data[0])
    }
    setLoading(false)
  }, [selectedApp])

  useEffect(() => { fetchApps() }, [])

  const togglePermission = (perm: string) => {
    setForm(f => ({
      ...f,
      permissions: f.permissions.includes(perm)
        ? f.permissions.filter(p => p !== perm)
        : [...f.permissions, perm]
    }))
  }

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedApp) return
    setSaving(true)
    setFormError('')

    const res = await fetch(`/api/admin/apps/${selectedApp.id}/roles`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })
    const data = await res.json()
    setSaving(false)

    if (!data.success) {
      setFormError(data.error || 'Failed to create role')
      return
    }

    setShowForm(false)
    setForm({ name: '', label: '', description: '', permissions: [] })
    await fetchApps()
  }

  return (
    <div className="animate-fadeInUp">
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.6rem', color: 'var(--text-primary)', marginBottom: 4 }}>
          Roles Management
        </h1>
        <p style={{ fontSize: '0.875rem', color: 'var(--text-tertiary)' }}>
          Configure roles and permissions for each connected application
        </p>
      </div>

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '40px' }}>
          <Loader2 size={24} className="animate-spin" color="var(--text-tertiary)" />
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '220px 1fr', gap: 16, alignItems: 'start' }}>
          {/* App selector */}
          <div className="card" style={{ padding: '12px', position: 'sticky', top: 80 }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.06em', padding: '4px 8px', marginBottom: 6 }}>
              Applications
            </div>
            {apps.map(app => (
              <button
                key={app.id}
                onClick={() => setSelectedApp(app)}
                className={`nav-item ${selectedApp?.id === app.id ? 'active' : ''}`}
              >
                <AppWindow size={15} />
                <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{app.name}</span>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)' }}>{app.roles.length}</span>
              </button>
            ))}
          </div>

          {/* Roles panel */}
          {selectedApp ? (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <div>
                  <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.1rem', color: 'var(--text-primary)', marginBottom: 2 }}>
                    {selectedApp.name}
                  </h2>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-tertiary)' }}>
                    {selectedApp.roles.length} roles defined
                  </div>
                </div>
                <button onClick={() => setShowForm(true)} className="btn btn-primary" style={{ padding: '8px 16px' }}>
                  <Plus size={15} /> Add Role
                </button>
              </div>

              {selectedApp.roles.length === 0 ? (
                <div className="card" style={{ padding: '32px', textAlign: 'center' }}>
                  <Shield size={28} color="var(--text-tertiary)" style={{ margin: '0 auto 12px', opacity: 0.3 }} />
                  <div style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: 16 }}>No roles yet for this application</div>
                  <button onClick={() => setShowForm(true)} className="btn btn-secondary" style={{ margin: '0 auto' }}>
                    <Plus size={15} /> Create first role
                  </button>
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12 }}>
                  {selectedApp.roles.map(role => (
                    <div key={role.id} className="card" style={{ padding: '16px 18px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                        <div style={{
                          width: 32, height: 32, borderRadius: 8,
                          background: 'var(--accent-subtle)', border: '1px solid var(--border-focus)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}>
                          <Shield size={16} color="var(--accent-primary)" />
                        </div>
                        <div>
                          <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '0.9rem' }}>{role.label}</div>
                          <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--text-tertiary)' }}>{role.name}</div>
                        </div>
                      </div>

                      {role.description && (
                        <p style={{ fontSize: '0.78rem', color: 'var(--text-tertiary)', marginBottom: 10 }}>{role.description}</p>
                      )}

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                        {role.permissions.map(perm => (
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
                        {role.permissions.length === 0 && (
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>No permissions defined</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="card" style={{ padding: '32px', textAlign: 'center' }}>
              <div style={{ color: 'var(--text-tertiary)', fontSize: '0.9rem' }}>Select an application to manage its roles</div>
            </div>
          )}
        </div>
      )}

      {/* Create role modal */}
      {showForm && selectedApp && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 100,
          background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: 24,
        }}>
          <div className="card animate-fadeInUp" style={{ width: '100%', maxWidth: 480, padding: 0, overflow: 'hidden' }}>
            <div style={{
              padding: '18px 24px', borderBottom: '1px solid var(--border-subtle)',
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              background: 'var(--bg-input)',
            }}>
              <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)' }}>
                New Role — {selectedApp.name}
              </span>
              <button onClick={() => setShowForm(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', display: 'flex' }}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateRole} style={{ padding: '20px 24px' }}>
              <div style={{ marginBottom: 14 }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 5 }}>Role Name (key)</label>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                  {ROLE_SUGGESTIONS.map(s => (
                    <button key={s} type="button" onClick={() => setForm(f => ({ ...f, name: s, label: s.charAt(0).toUpperCase() + s.slice(1) }))}
                      style={{
                        padding: '3px 10px', borderRadius: 6, border: '1px solid var(--border-default)',
                        background: form.name === s ? 'var(--accent-subtle)' : 'var(--bg-input)',
                        color: form.name === s ? 'var(--accent-primary)' : 'var(--text-tertiary)',
                        fontSize: '0.78rem', cursor: 'pointer',
                      }}>
                      {s}
                    </button>
                  ))}
                </div>
                <input className="input" placeholder="e.g. manager" value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value.toLowerCase().replace(/\s+/g, '_') }))} required />
              </div>

              <div style={{ marginBottom: 14 }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 5 }}>Display Label</label>
                <input className="input" placeholder="e.g. Manager" value={form.label}
                  onChange={e => setForm(f => ({ ...f, label: e.target.value }))} required />
              </div>

              <div style={{ marginBottom: 16 }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>Permissions</label>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {PERMISSION_SUGGESTIONS.map(perm => (
                    <button key={perm} type="button" onClick={() => togglePermission(perm)}
                      style={{
                        padding: '5px 12px', borderRadius: 7,
                        border: '1px solid',
                        borderColor: form.permissions.includes(perm) ? 'var(--accent-primary)' : 'var(--border-default)',
                        background: form.permissions.includes(perm) ? 'var(--accent-subtle)' : 'var(--bg-input)',
                        color: form.permissions.includes(perm) ? 'var(--accent-primary)' : 'var(--text-secondary)',
                        fontSize: '0.82rem', fontFamily: 'var(--font-mono)', cursor: 'pointer',
                        transition: 'all 0.15s',
                      }}>
                      {perm}
                    </button>
                  ))}
                </div>
              </div>

              {formError && (
                <div style={{ marginBottom: 14, padding: '10px 14px', background: 'var(--danger-bg)', color: 'var(--danger)', borderRadius: 8, fontSize: '0.875rem' }}>
                  {formError}
                </div>
              )}

              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" onClick={() => setShowForm(false)} className="btn btn-ghost" style={{ flex: 1 }}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving} style={{ flex: 1 }}>
                  {saving ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
                  Create Role
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
