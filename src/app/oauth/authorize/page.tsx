'use client'
// src/app/oauth/authorize/page.tsx
// Consent page shown to user before issuing authorization code
import { useSearchParams, useRouter } from 'next/navigation'
import { useState, useEffect, Suspense } from 'react'
import { Shield, CheckCircle2, X, AppWindow, User, Mail, Layers, Loader2 } from 'lucide-react'
import { ThemeToggle } from '@/components/ui/ThemeToggle'

interface AppInfo {
  name: string
  slug: string
  description?: string
  logoUrl?: string
  allowedScopes: string[]
}

const SCOPE_LABELS: Record<string, { label: string; description: string; icon: React.ReactNode }> = {
  openid:  { label: 'OpenID',  description: 'Verify your identity',          icon: <Shield size={15} /> },
  profile: { label: 'Profile', description: 'Read your name and username',    icon: <User size={15} /> },
  email:   { label: 'Email',   description: 'Read your email address',        icon: <Mail size={15} /> },
  roles:   { label: 'Roles',   description: 'Read your role in this application', icon: <Layers size={15} /> },
}

function ConsentContent() {
  const searchParams = useSearchParams()
  const router = useRouter()

  const clientId    = searchParams.get('client_id') || ''
  const redirectUri = searchParams.get('redirect_uri') || ''
  const scope       = searchParams.get('scope') || 'openid profile email'
  const state       = searchParams.get('state') || ''
  const codeChallenge       = searchParams.get('code_challenge') || ''
  const codeChallengeMethod = searchParams.get('code_challenge_method') || ''

  const [app, setApp] = useState<AppInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [approving, setApproving] = useState(false)
  const [error, setError] = useState('')

  const requestedScopes = scope.split(' ').filter(Boolean)

  useEffect(() => {
    fetch(`/api/oauth/app-info?client_id=${clientId}`)
      .then(r => r.json())
      .then(d => { if (d.success) setApp(d.data); else setError('Unknown application') })
      .catch(() => setError('Failed to load application info'))
      .finally(() => setLoading(false))
  }, [clientId])

  const handleApprove = async () => {
    setApproving(true)
    const res = await fetch('/api/oauth/authorize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: clientId,
        redirect_uri: redirectUri,
        scope,
        state,
        code_challenge: codeChallenge || undefined,
        code_challenge_method: codeChallengeMethod || undefined,
      })
    })
    const data = await res.json()
    setApproving(false)

    if (data.success) {
      window.location.href = data.redirectUrl
    } else {
      setError(data.error || 'Authorization failed')
    }
  }

  const handleDeny = () => {
    const url = new URL(redirectUri)
    url.searchParams.set('error', 'access_denied')
    url.searchParams.set('error_description', 'User denied access')
    if (state) url.searchParams.set('state', state)
    window.location.href = url.toString()
  }

  if (loading) return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
      <Loader2 size={28} className="animate-spin" color="var(--accent-primary)" />
    </div>
  )

  return (
    <div className="tech-bg" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '24px 16px' }}>
      {/* Header */}
      <div style={{
        position: 'fixed', top: 0, left: 0, right: 0,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '14px 24px',
        borderBottom: '1px solid var(--border-subtle)',
        background: 'var(--bg-glass)', backdropFilter: 'blur(20px)',
        zIndex: 50,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 28, height: 28, borderRadius: 7, background: 'var(--accent-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Shield size={16} color="white" />
          </div>
          <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-primary)' }}>SSO Portal</span>
        </div>
        <ThemeToggle />
      </div>

      {/* Consent card */}
      <div className="card animate-fadeInUp" style={{ width: '100%', maxWidth: 420, padding: 0, overflow: 'hidden', marginTop: 60 }}>
        {/* App header */}
        <div style={{ padding: '28px 32px 20px', borderBottom: '1px solid var(--border-subtle)', background: 'var(--bg-input)', textAlign: 'center' }}>
          <div style={{
            width: 56, height: 56, borderRadius: 14,
            background: 'var(--accent-subtle)', border: '1px solid var(--border-focus)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 12px',
          }}>
            <AppWindow size={28} color="var(--accent-primary)" />
          </div>
          <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.15rem', color: 'var(--text-primary)', marginBottom: 4 }}>
            {app?.name || 'Unknown App'}
          </div>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-tertiary)' }}>
            is requesting access to your SSO account
          </div>
        </div>

        <div style={{ padding: '20px 32px 28px' }}>
          {error ? (
            <div style={{ padding: '12px 14px', background: 'var(--danger-bg)', color: 'var(--danger)', borderRadius: 8, fontSize: '0.875rem', marginBottom: 16 }}>
              {error}
            </div>
          ) : (
            <>
              {/* Requested scopes */}
              <div style={{ marginBottom: 20 }}>
                <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>
                  This app will be able to:
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {requestedScopes.map(s => {
                    const info = SCOPE_LABELS[s]
                    if (!info) return null
                    return (
                      <div key={s} style={{
                        display: 'flex', alignItems: 'center', gap: 12,
                        padding: '10px 14px', borderRadius: 10,
                        background: 'var(--bg-input)', border: '1px solid var(--border-subtle)',
                      }}>
                        <div style={{ color: 'var(--accent-primary)', flexShrink: 0 }}>{info.icon}</div>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-primary)' }}>{info.label}</div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-tertiary)' }}>{info.description}</div>
                        </div>
                        <CheckCircle2 size={15} color="var(--success)" style={{ marginLeft: 'auto', flexShrink: 0 }} />
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Redirect notice */}
              <div style={{ marginBottom: 20, padding: '10px 14px', background: 'var(--bg-input)', borderRadius: 8, fontSize: '0.78rem', color: 'var(--text-tertiary)' }}>
                You will be redirected to: <strong style={{ color: 'var(--text-secondary)', wordBreak: 'break-all' }}>{new URL(redirectUri).origin}</strong>
              </div>

              {/* Action buttons */}
              <div style={{ display: 'flex', gap: 10 }}>
                <button onClick={handleDeny} className="btn btn-ghost" style={{ flex: 1 }} disabled={approving}>
                  <X size={15} /> Deny
                </button>
                <button onClick={handleApprove} className="btn btn-primary" style={{ flex: 2 }} disabled={approving}>
                  {approving ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
                  Allow Access
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <div style={{ marginTop: 20, fontSize: '0.75rem', color: 'var(--text-tertiary)', textAlign: 'center', maxWidth: 320 }}>
        By allowing, you authorize this application to access your information as described above.
        You can revoke access at any time from your dashboard.
      </div>
    </div>
  )
}

export default function AuthorizePage() {
  return (
    <Suspense fallback={<div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}><Loader2 size={28} className="animate-spin" /></div>}>
      <ConsentContent />
    </Suspense>
  )
}
