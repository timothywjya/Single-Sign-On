'use client'
// src/components/admin/AdminAppsClient.tsx
import { useState, useEffect, useCallback } from 'react'
import { AppWindow, Plus, Copy, Eye, EyeOff, CheckCircle2, Loader2, RefreshCw, X, Shield, ExternalLink } from 'lucide-react'

interface AppRecord {
  id: string
  name: string
  slug: string
  description?: string
  clientId: string
  redirectUris: string[]
  allowedScopes: string[]
  nikLoginUrl?: string
  isActive: boolean
  createdAt: string
  roles: { id: string; name: string; label: string }[]
  _count: { userAppRoles: number }
}

interface NewSecretData {
  appName: string
  clientId: string
  clientSecret: string
}

export function AdminAppsClient() {
  const [apps, setApps] = useState<AppRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [newSecret, setNewSecret] = useState<NewSecretData | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const [form, setForm] = useState({
    name: '', slug: '', description: '',
    redirectUris: 'http://localhost:3001/auth/callback',
    nikLoginUrl: '', logoUrl: '',
    allowedScopes: ['openid', 'profile', 'email', 'roles'],
  })

  const fetchApps = useCallback(async () => {
    setLoading(true)
    const res = await fetch('/api/admin/apps')
    const data = await res.json()
    if (data.success) setApps(data.data)
    setLoading(false)
  }, [])

  useEffect(() => { fetchApps() }, [fetchApps])

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text)
    setCopied(key)
    setTimeout(() => setCopied(null), 2000)
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setFormError('')

    const res = await fetch('/api/admin/apps', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...form,
        redirectUris: form.redirectUris.split('\n').map(s => s.trim()).filter(Boolean),
        nikLoginUrl: form.nikLoginUrl || undefined,
        logoUrl: form.logoUrl || undefined,
      }),
    })
    const data = await res.json()
    setSaving(false)

    if (!data.success) {
      setFormError(data.error || 'Failed to create application')
      return
    }

    setNewSecret({
      appName: data.data.name,
      clientId: data.data.clientId,
      clientSecret: data.data.clientSecret,
    })
    setShowForm(false)
    setForm({ name: '', slug: '', description: '', redirectUris: '', nikLoginUrl: '', logoUrl: '', allowedScopes: ['openid','profile','email','roles'] })
    await fetchApps()
  }

  // Auto-generate slug from name
  const handleNameChange = (name: string) => {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    setForm(f => ({ ...f, name, slug }))
  }

  return (
    <div className="animate-fadeInUp">
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.6rem', color: 'var(--text-primary)', marginBottom: 4 }}>
            Applications
          </h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-tertiary)' }}>
            Manage OAuth2 client applications connected to this SSO
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={fetchApps} className="btn btn-ghost"><RefreshCw size={15} /></button>
          <button onClick={() => setShowForm(true)} className="btn btn-primary">
            <Plus size={15} /> New Application
          </button>
        </div>
      </div>

      {/* New Secret Alert */}
      {newSecret && (
        <div style={{
          marginBottom: 20, padding: '18px 20px',
          background: 'var(--success-bg)', border: '1px solid rgba(5,150,105,0.3)',
          borderRadius: 12,
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <CheckCircle2 size={18} color="var(--success)" />
              <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                Application "{newSecret.appName}" created
              </span>
            </div>
            <button onClick={() => setNewSecret(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', display: 'flex' }}>
              <X size={16} />
            </button>
          </div>
          <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: 12 }}>
            ⚠️ Copy the client secret now — it will <strong>never be shown again</strong>.
          </div>
          {[
            { label: 'Client ID', value: newSecret.clientId },
            { label: 'Client Secret', value: newSecret.clientSecret },
          ].map(item => (
            <div key={item.label} style={{ marginBottom: 8 }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-tertiary)', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                {item.label}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <code style={{
                  flex: 1, padding: '8px 12px',
                  background: 'var(--bg-surface)', borderRadius: 8,
                  fontFamily: 'var(--font-mono)', fontSize: '0.82rem',
                  color: 'var(--text-primary)', border: '1px solid var(--border-default)',
                  overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                }}>
                  {item.value}
                </code>
                <button
                  className="btn btn-ghost"
                  style={{ padding: '8px 12px', flexShrink: 0 }}
                  onClick={() => handleCopy(item.value, item.label)}
                >
                  {copied === item.label ? <CheckCircle2 size={14} color="var(--success)" /> : <Copy size={14} />}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create form modal */}
      {showForm && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 100,
          background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: 24,
        }}>
          <div className="card animate-fadeInUp" style={{ width: '100%', maxWidth: 520, padding: 0, overflow: 'hidden', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{
              padding: '20px 24px', borderBottom: '1px solid var(--border-subtle)',
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              background: 'var(--bg-input)',
            }}>
              <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)' }}>
                New Application
              </span>
              <button onClick={() => setShowForm(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', display: 'flex' }}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreate} style={{ padding: '20px 24px' }}>
              {[
                { key: 'name', label: 'Application Name', placeholder: 'ERP System', onChange: (v: string) => handleNameChange(v) },
                { key: 'slug', label: 'Slug (auto)', placeholder: 'erp-system' },
                { key: 'description', label: 'Description', placeholder: 'Enterprise Resource Planning (optional)' },
                { key: 'nikLoginUrl', label: 'NIK Login URL (optional)', placeholder: 'https://app.company.com/nik-login' },
              ].map(field => (
                <div key={field.key} style={{ marginBottom: 14 }}>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 5 }}>
                    {field.label}
                  </label>
                  <input
                    className="input"
                    placeholder={field.placeholder}
                    value={(form as any)[field.key]}
                    onChange={e => field.onChange ? field.onChange(e.target.value) : setForm(f => ({ ...f, [field.key]: e.target.value }))}
                    required={field.key === 'name'}
                  />
                </div>
              ))}

              <div style={{ marginBottom: 16 }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 5 }}>
                  Redirect URIs (one per line)
                </label>
                <textarea
                  className="input"
                  style={{ minHeight: 80, resize: 'vertical' }}
                  placeholder="https://app.example.com/auth/callback"
                  value={form.redirectUris}
                  onChange={e => setForm(f => ({ ...f, redirectUris: e.target.value }))}
                  required
                />
              </div>

              {formError && (
                <div style={{ marginBottom: 14, padding: '10px 14px', background: 'var(--danger-bg)', color: 'var(--danger)', borderRadius: 8, fontSize: '0.875rem' }}>
                  {formError}
                </div>
              )}

              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" onClick={() => setShowForm(false)} className="btn btn-ghost" style={{ flex: 1 }}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving} style={{ flex: 1 }}>
                  {saving ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
                  Create Application
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Apps grid */}
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '40px' }}>
          <Loader2 size={24} className="animate-spin" color="var(--text-tertiary)" />
        </div>
      ) : apps.length === 0 ? (
        <div className="card" style={{ padding: '40px', textAlign: 'center' }}>
          <AppWindow size={32} color="var(--text-tertiary)" style={{ margin: '0 auto 12px', opacity: 0.3 }} />
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: 16 }}>No applications yet</div>
          <button onClick={() => setShowForm(true)} className="btn btn-primary" style={{ margin: '0 auto' }}>
            <Plus size={15} /> Create first application
          </button>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 16 }}>
          {apps.map(app => (
            <div key={app.id} className="card" style={{ padding: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{
                    width: 40, height: 40, borderRadius: 10,
                    background: 'var(--accent-subtle)', border: '1px solid var(--border-focus)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    <AppWindow size={20} color="var(--accent-primary)" />
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '0.95rem' }}>{app.name}</div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: 'var(--text-tertiary)' }}>/{app.slug}</div>
                  </div>
                </div>
                <span className={`badge ${app.isActive ? 'badge-success' : 'badge-neutral'}`} style={{ fontSize: '0.7rem' }}>
                  {app.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>

              {app.description && (
                <p style={{ fontSize: '0.82rem', color: 'var(--text-tertiary)', marginBottom: 12 }}>{app.description}</p>
              )}

              {/* Client ID */}
              <div style={{ marginBottom: 12 }}>
                <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>
                  Client ID
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <code style={{
                    flex: 1, fontFamily: 'var(--font-mono)', fontSize: '0.72rem',
                    color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }}>
                    {app.clientId}
                  </code>
                  <button
                    onClick={() => handleCopy(app.clientId, app.id)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', display: 'flex', padding: 2, flexShrink: 0 }}
                  >
                    {copied === app.id ? <CheckCircle2 size={13} color="var(--success)" /> : <Copy size={13} />}
                  </button>
                </div>
              </div>

              {/* Stats */}
              <div style={{ display: 'flex', gap: 12, marginBottom: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.78rem', color: 'var(--text-tertiary)' }}>
                  <Shield size={13} /> {app.roles.length} roles
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.78rem', color: 'var(--text-tertiary)' }}>
                  {app._count.userAppRoles} users
                </div>
              </div>

              {/* Roles */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                {app.roles.map(role => (
                  <span key={role.id} className="badge badge-info" style={{ fontSize: '0.7rem' }}>
                    {role.label}
                  </span>
                ))}
              </div>

              {app.nikLoginUrl && (
                <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.78rem', color: 'var(--accent-primary)' }}>
                  <ExternalLink size={12} />
                  NIK Login URL configured
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
