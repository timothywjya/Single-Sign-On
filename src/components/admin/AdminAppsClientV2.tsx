'use client'
// src/components/admin/AdminAppsClientV2.tsx
// Enhanced version with credentials panel, secret rotation, detail view
import { useState, useEffect, useCallback } from 'react'
import {
  AppWindow, Plus, Copy, CheckCircle2, Loader2, RefreshCw, X, Shield,
  ExternalLink, RotateCcw, Eye, EyeOff, Users, Key, ChevronRight,
  ToggleLeft, ToggleRight, Trash2, AlertTriangle, Settings
} from 'lucide-react'

interface AppRole { id: string; name: string; label: string; permissions: string[] }
interface AppUser {
  user: { id: string; username: string; fullName: string; email: string }
  role: { name: string; label: string }
}
interface AppRecord {
  id: string; name: string; slug: string; description?: string
  clientId: string; redirectUris: string[]; allowedScopes: string[]
  nikLoginUrl?: string; isActive: boolean; createdAt: string
  roles: AppRole[]
  userAppRoles: AppUser[]
  _count: { userAppRoles: number }
}

export function AdminAppsClientV2() {
  const [apps, setApps] = useState<AppRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedApp, setSelectedApp] = useState<AppRecord | null>(null)
  const [activeTab, setActiveTab] = useState<'credentials'|'roles'|'users'|'settings'>('credentials')
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [newSecret, setNewSecret] = useState<{ appName: string; clientId: string; clientSecret: string } | null>(null)
  const [rotatedSecret, setRotatedSecret] = useState<string | null>(null)
  const [showSecret, setShowSecret] = useState(false)
  const [copied, setCopied] = useState<string | null>(null)
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const [form, setForm] = useState({
    name: '', slug: '', description: '',
    redirectUris: 'http://localhost:3001/auth/callback',
    nikLoginUrl: '', allowedScopes: ['openid','profile','email','roles'],
  })

  const fetchApps = useCallback(async () => {
    setLoading(true)
    const res = await fetch('/api/admin/apps')
    const data = await res.json()
    if (data.success) {
      setApps(data.data)
      // Refresh selected app detail
      if (selectedApp) {
        const detail = await fetch(`/api/admin/apps/${selectedApp.id}`).then(r => r.json())
        if (detail.success) setSelectedApp(detail.data)
      }
    }
    setLoading(false)
  }, [selectedApp?.id])

  useEffect(() => { fetchApps() }, [])

  const selectApp = async (app: AppRecord) => {
    const detail = await fetch(`/api/admin/apps/${app.id}`).then(r => r.json())
    if (detail.success) setSelectedApp(detail.data)
    else setSelectedApp(app)
    setActiveTab('credentials')
    setRotatedSecret(null)
  }

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text)
    setCopied(key)
    setTimeout(() => setCopied(null), 2000)
  }

  const handleRotateSecret = async () => {
    if (!selectedApp) return
    if (!confirm('Rotate client secret? All integrations using the current secret will break immediately.')) return
    setActionLoading('rotate')
    const res = await fetch(`/api/admin/apps/${selectedApp.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'rotate_secret' })
    })
    const data = await res.json()
    setActionLoading(null)
    if (data.success) setRotatedSecret(data.data.clientSecret)
  }

  const handleToggleActive = async () => {
    if (!selectedApp) return
    setActionLoading('toggle')
    const res = await fetch(`/api/admin/apps/${selectedApp.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'toggle_active' })
    })
    const data = await res.json()
    setActionLoading(null)
    if (data.success) {
      setSelectedApp(a => a ? { ...a, isActive: data.data.isActive } : null)
      await fetchApps()
    }
  }

  const handleDelete = async () => {
    if (!selectedApp) return
    if (!confirm(`Delete "${selectedApp.name}"? This cannot be undone.`)) return
    await fetch(`/api/admin/apps/${selectedApp.id}`, { method: 'DELETE' })
    setSelectedApp(null)
    await fetchApps()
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
      })
    })
    const data = await res.json()
    setSaving(false)
    if (!data.success) { setFormError(data.error || 'Failed'); return }
    setNewSecret({ appName: data.data.name, clientId: data.data.clientId, clientSecret: data.data.clientSecret })
    setShowCreateForm(false)
    await fetchApps()
  }

  const CodeBlock = ({ label, value, id }: { label: string; value: string; id: string }) => (
    <div style={{ marginBottom: 14 }}>
      <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 5 }}>
        {label}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <code style={{
          flex: 1, padding: '9px 12px',
          background: 'var(--bg-input)', borderRadius: 8,
          fontFamily: 'var(--font-mono)', fontSize: '0.8rem',
          color: 'var(--text-primary)', border: '1px solid var(--border-default)',
          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          display: 'block',
        }}>
          {value}
        </code>
        <button className="btn btn-ghost" style={{ padding: '8px 10px', flexShrink: 0 }}
          onClick={() => handleCopy(value, id)}>
          {copied === id ? <CheckCircle2 size={14} color="var(--success)" /> : <Copy size={14} />}
        </button>
      </div>
    </div>
  )

  const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'https://your-sso.com'

  return (
    <div className="animate-fadeInUp">
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.6rem', color: 'var(--text-primary)', marginBottom: 4 }}>Applications</h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-tertiary)' }}>{apps.length} registered applications</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={fetchApps} className="btn btn-ghost"><RefreshCw size={15} /></button>
          <button onClick={() => setShowCreateForm(true)} className="btn btn-primary"><Plus size={15} /> New App</button>
        </div>
      </div>

      {/* New secret alert */}
      {newSecret && (
        <div style={{ marginBottom: 16, padding: '16px 20px', background: 'var(--success-bg)', border: '1px solid rgba(5,150,105,0.3)', borderRadius: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
            <span style={{ fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 7 }}>
              <CheckCircle2 size={16} color="var(--success)" /> "{newSecret.appName}" created
            </span>
            <button onClick={() => setNewSecret(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', display: 'flex' }}><X size={15} /></button>
          </div>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: 12 }}>
            ⚠️ Save the client secret now — it will <strong>never be shown again</strong>.
          </p>
          <CodeBlock label="Client ID"     value={newSecret.clientId}     id="new-cid" />
          <CodeBlock label="Client Secret" value={newSecret.clientSecret} id="new-cs" />
        </div>
      )}

      {/* Main layout: app list + detail */}
      <div style={{ display: 'grid', gridTemplateColumns: selectedApp ? '260px 1fr' : '1fr', gap: 16, alignItems: 'start' }}>

        {/* App list */}
        <div className="card" style={{ padding: '8px' }}>
          {loading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 24 }}>
              <Loader2 size={20} className="animate-spin" color="var(--text-tertiary)" />
            </div>
          ) : apps.length === 0 ? (
            <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-tertiary)', fontSize: '0.875rem' }}>
              No applications yet
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {apps.map(app => (
                <button key={app.id} onClick={() => selectApp(app)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 10,
                    padding: '10px 12px', borderRadius: 10, border: 'none',
                    background: selectedApp?.id === app.id ? 'var(--accent-subtle)' : 'transparent',
                    cursor: 'pointer', textAlign: 'left', width: '100%',
                    transition: 'background 0.15s',
                  }}
                  onMouseEnter={e => { if (selectedApp?.id !== app.id) e.currentTarget.style.background = 'var(--bg-input)' }}
                  onMouseLeave={e => { if (selectedApp?.id !== app.id) e.currentTarget.style.background = 'transparent' }}
                >
                  <div style={{
                    width: 34, height: 34, borderRadius: 9, flexShrink: 0,
                    background: selectedApp?.id === app.id ? 'var(--accent-primary)' : 'var(--bg-input)',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: selectedApp?.id === app.id ? 'white' : 'var(--text-tertiary)',
                  }}>
                    <AppWindow size={16} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.875rem', color: selectedApp?.id === app.id ? 'var(--accent-primary)' : 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {app.name}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-tertiary)' }}>
                      {app.isActive ? '● Active' : '○ Inactive'} · {app._count?.userAppRoles || 0} users
                    </div>
                  </div>
                  <ChevronRight size={14} color="var(--text-tertiary)" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* App detail */}
        {selectedApp && (
          <div className="card animate-fadeIn" style={{ padding: 0, overflow: 'hidden' }}>
            {/* App header */}
            <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--border-subtle)', background: 'var(--bg-input)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 44, height: 44, borderRadius: 11, background: 'var(--accent-subtle)', border: '1px solid var(--border-focus)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <AppWindow size={22} color="var(--accent-primary)" />
                </div>
                <div>
                  <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.05rem', color: 'var(--text-primary)' }}>{selectedApp.name}</div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <code style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: 'var(--text-tertiary)' }}>/{selectedApp.slug}</code>
                    <span className={`badge ${selectedApp.isActive ? 'badge-success' : 'badge-neutral'}`} style={{ fontSize: '0.68rem' }}>
                      {selectedApp.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button onClick={handleToggleActive} className="btn btn-ghost" style={{ fontSize: '0.8rem', padding: '7px 12px' }}
                  disabled={actionLoading === 'toggle'}>
                  {actionLoading === 'toggle' ? <Loader2 size={13} className="animate-spin" /> : selectedApp.isActive ? <ToggleRight size={15} /> : <ToggleLeft size={15} />}
                  {selectedApp.isActive ? 'Disable' : 'Enable'}
                </button>
                <button onClick={handleDelete} className="btn btn-danger" style={{ fontSize: '0.8rem', padding: '7px 12px' }}>
                  <Trash2 size={13} /> Delete
                </button>
              </div>
            </div>

            {/* Tabs */}
            <div style={{ display: 'flex', borderBottom: '1px solid var(--border-subtle)', padding: '0 24px' }}>
              {([
                { key: 'credentials', label: 'Credentials', icon: <Key size={14} /> },
                { key: 'roles',       label: 'Roles',       icon: <Shield size={14} /> },
                { key: 'users',       label: 'Users',       icon: <Users size={14} /> },
                { key: 'settings',    label: 'Settings',    icon: <Settings size={14} /> },
              ] as const).map(tab => (
                <button key={tab.key} onClick={() => setActiveTab(tab.key)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 6,
                    padding: '12px 14px', border: 'none', background: 'none',
                    cursor: 'pointer', fontSize: '0.85rem', fontWeight: 500,
                    color: activeTab === tab.key ? 'var(--accent-primary)' : 'var(--text-tertiary)',
                    borderBottom: `2px solid ${activeTab === tab.key ? 'var(--accent-primary)' : 'transparent'}`,
                    marginBottom: -1, transition: 'all 0.15s',
                  }}>
                  {tab.icon}{tab.label}
                </button>
              ))}
            </div>

            <div style={{ padding: '24px' }}>
              {/* ── CREDENTIALS TAB ─────────────────────────────── */}
              {activeTab === 'credentials' && (
                <div className="animate-fadeIn">
                  {/* Rotated secret alert */}
                  {rotatedSecret && (
                    <div style={{ marginBottom: 20, padding: '14px 16px', background: 'var(--warning-bg)', border: '1px solid rgba(217,119,6,0.25)', borderRadius: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                        <span style={{ fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                          <AlertTriangle size={15} color="var(--warning)" /> New secret generated
                        </span>
                        <button onClick={() => setRotatedSecret(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', display: 'flex' }}><X size={14} /></button>
                      </div>
                      <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: 10 }}>Save this — it won't be shown again.</p>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <code style={{ flex: 1, padding: '8px 12px', background: 'var(--bg-surface)', borderRadius: 8, fontFamily: 'var(--font-mono)', fontSize: '0.78rem', color: 'var(--text-primary)', border: '1px solid var(--border-default)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {rotatedSecret}
                        </code>
                        <button className="btn btn-ghost" style={{ padding: '7px 10px', flexShrink: 0 }}
                          onClick={() => handleCopy(rotatedSecret, 'rotated')}>
                          {copied === 'rotated' ? <CheckCircle2 size={14} color="var(--success)" /> : <Copy size={14} />}
                        </button>
                      </div>
                    </div>
                  )}

                  <CodeBlock label="Client ID"     value={selectedApp.clientId}  id={`cid-${selectedApp.id}`} />

                  <div style={{ marginBottom: 20 }}>
                    <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 5 }}>
                      Client Secret
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <code style={{ flex: 1, padding: '9px 12px', background: 'var(--bg-input)', borderRadius: 8, fontFamily: 'var(--font-mono)', fontSize: '0.8rem', color: 'var(--text-tertiary)', border: '1px solid var(--border-default)' }}>
                        ••••••••••••••••••••••••
                      </code>
                      <button onClick={handleRotateSecret} className="btn btn-ghost" style={{ padding: '8px 12px', flexShrink: 0, gap: 5, fontSize: '0.8rem' }}
                        disabled={actionLoading === 'rotate'}>
                        {actionLoading === 'rotate' ? <Loader2 size={13} className="animate-spin" /> : <RotateCcw size={13} />}
                        Rotate
                      </button>
                    </div>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)', marginTop: 5 }}>
                      Secret is hashed and cannot be displayed. Rotate to get a new one.
                    </p>
                  </div>

                  {/* OAuth endpoints */}
                  <div style={{ marginTop: 20, padding: '16px', background: 'var(--bg-input)', borderRadius: 10, border: '1px solid var(--border-subtle)' }}>
                    <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 12 }}>
                      OAuth2 Endpoints
                    </div>
                    {[
                      { label: 'Discovery',      url: `${baseUrl}/.well-known/openid-configuration` },
                      { label: 'Authorization',  url: `${baseUrl}/api/oauth/authorize` },
                      { label: 'Token',          url: `${baseUrl}/api/oauth/token` },
                      { label: 'UserInfo',       url: `${baseUrl}/api/oauth/userinfo` },
                      { label: 'Introspect',     url: `${baseUrl}/api/oauth/introspect` },
                      { label: 'Revoke',         url: `${baseUrl}/api/oauth/revoke` },
                    ].map(ep => (
                      <div key={ep.label} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                        <span style={{ fontSize: '0.78rem', color: 'var(--text-tertiary)', width: 90, flexShrink: 0 }}>{ep.label}</span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1, minWidth: 0 }}>
                          <code style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>
                            {ep.url}
                          </code>
                          <button onClick={() => handleCopy(ep.url, ep.label)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', display: 'flex', padding: 2, flexShrink: 0 }}>
                            {copied === ep.label ? <CheckCircle2 size={12} color="var(--success)" /> : <Copy size={12} />}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Redirect URIs */}
                  <div style={{ marginTop: 16, padding: '14px 16px', background: 'var(--bg-input)', borderRadius: 10, border: '1px solid var(--border-subtle)' }}>
                    <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
                      Registered Redirect URIs
                    </div>
                    {selectedApp.redirectUris.map((uri, i) => (
                      <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                        <div style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--success)', flexShrink: 0 }} />
                        <code style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>{uri}</code>
                      </div>
                    ))}
                    {selectedApp.nikLoginUrl && (
                      <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--border-subtle)', fontSize: '0.78rem', color: 'var(--accent-primary)' }}>
                        NIK Login URL: <code style={{ fontFamily: 'var(--font-mono)' }}>{selectedApp.nikLoginUrl}</code>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ── ROLES TAB ────────────────────────────────────── */}
              {activeTab === 'roles' && (
                <div className="animate-fadeIn">
                  {selectedApp.roles?.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '24px', color: 'var(--text-tertiary)' }}>
                      <Shield size={28} style={{ margin: '0 auto 12px', opacity: 0.2 }} />
                      <div>No roles defined yet</div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {selectedApp.roles?.map(role => (
                        <div key={role.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderRadius: 10, background: 'var(--bg-input)', border: '1px solid var(--border-subtle)' }}>
                          <div style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--accent-subtle)', border: '1px solid var(--border-focus)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Shield size={15} color="var(--accent-primary)" />
                          </div>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--text-primary)' }}>{role.label}</div>
                            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: 'var(--text-tertiary)' }}>{role.name}</div>
                          </div>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, justifyContent: 'flex-end' }}>
                            {role.permissions.map(p => (
                              <span key={p} style={{ padding: '1px 7px', borderRadius: 4, background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', fontSize: '0.68rem', fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>{p}</span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ── USERS TAB ────────────────────────────────────── */}
              {activeTab === 'users' && (
                <div className="animate-fadeIn">
                  {!selectedApp.userAppRoles || selectedApp.userAppRoles.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '24px', color: 'var(--text-tertiary)' }}>
                      <Users size={28} style={{ margin: '0 auto 12px', opacity: 0.2 }} />
                      <div>No users assigned to this application yet</div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {selectedApp.userAppRoles.map((ur, i) => (
                        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: 10, background: 'var(--bg-input)', border: '1px solid var(--border-subtle)' }}>
                          <div style={{ width: 34, height: 34, borderRadius: 9, background: 'var(--accent-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 700, fontSize: '0.875rem', flexShrink: 0 }}>
                            {ur.user.fullName[0]?.toUpperCase()}
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontWeight: 500, fontSize: '0.875rem', color: 'var(--text-primary)' }}>{ur.user.fullName}</div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>@{ur.user.username}</div>
                          </div>
                          <span className="badge badge-info" style={{ fontSize: '0.72rem' }}>{ur.role.label}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ── SETTINGS TAB ─────────────────────────────────── */}
              {activeTab === 'settings' && (
                <div className="animate-fadeIn">
                  <div style={{ marginBottom: 16 }}>
                    <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 5 }}>Allowed Scopes</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {['openid','profile','email','roles'].map(s => (
                        <span key={s} className={`badge ${selectedApp.allowedScopes.includes(s) ? 'badge-info' : 'badge-neutral'}`} style={{ fontSize: '0.75rem' }}>
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div style={{ padding: '12px 16px', background: 'var(--danger-bg)', borderRadius: 10, border: '1px solid rgba(220,38,38,0.2)' }}>
                    <div style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--danger)', marginBottom: 4 }}>Danger Zone</div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: 10 }}>
                      Permanently delete this application. All user role assignments will be removed.
                    </div>
                    <button onClick={handleDelete} className="btn btn-danger" style={{ fontSize: '0.82rem' }}>
                      <Trash2 size={13} /> Delete Application
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Create form modal */}
      {showCreateForm && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <div className="card animate-fadeInUp" style={{ width: '100%', maxWidth: 500, padding: 0, overflow: 'hidden', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ padding: '18px 24px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--bg-input)' }}>
              <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, color: 'var(--text-primary)' }}>New Application</span>
              <button onClick={() => setShowCreateForm(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', display: 'flex' }}><X size={18} /></button>
            </div>
            <form onSubmit={handleCreate} style={{ padding: '20px 24px' }}>
              {[
                { key: 'name',        label: 'App Name',           placeholder: 'ERP System' },
                { key: 'slug',        label: 'Slug',               placeholder: 'erp-system' },
                { key: 'description', label: 'Description',        placeholder: 'Optional' },
                { key: 'nikLoginUrl', label: 'NIK Login URL',      placeholder: 'https://... (optional)' },
              ].map(f => (
                <div key={f.key} style={{ marginBottom: 12 }}>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 5 }}>{f.label}</label>
                  <input className="input" placeholder={f.placeholder} value={(form as any)[f.key]}
                    onChange={e => {
                      const v = e.target.value
                      if (f.key === 'name') {
                        const slug = v.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g,'')
                        setForm(p => ({ ...p, name: v, slug }))
                      } else {
                        setForm(p => ({ ...p, [f.key]: v }))
                      }
                    }}
                    required={f.key === 'name'} />
                </div>
              ))}
              <div style={{ marginBottom: 14 }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 5 }}>Redirect URIs (one per line)</label>
                <textarea className="input" style={{ minHeight: 72, resize: 'vertical' }}
                  value={form.redirectUris} onChange={e => setForm(p => ({ ...p, redirectUris: e.target.value }))} required />
              </div>
              {formError && <div style={{ marginBottom: 12, padding: '10px 14px', background: 'var(--danger-bg)', color: 'var(--danger)', borderRadius: 8, fontSize: '0.875rem' }}>{formError}</div>}
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" onClick={() => setShowCreateForm(false)} className="btn btn-ghost" style={{ flex: 1 }}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving} style={{ flex: 1 }}>
                  {saving ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />} Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
