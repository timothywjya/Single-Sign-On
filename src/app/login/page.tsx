'use client'
// src/app/login/page.tsx
import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff, User, Lock, Hash, Plus, ChevronRight, X, LogIn, Shield, Loader2 } from 'lucide-react'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import {
  getRememberedAccounts,
  saveRememberedAccount,
  removeRememberedAccount,
  type RememberedAccount,
} from '@/lib/accounts'

type LoginMode = 'credentials' | 'remembered' | 'register'

export default function LoginPage() {
  const router = useRouter()
  const [mode, setMode] = useState<'username' | 'nik'>('username')
  const [credential, setCredential] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [rememberedAccounts, setRememberedAccounts] = useState<RememberedAccount[]>([])
  const [loginMode, setLoginMode] = useState<LoginMode>('credentials')

  // Register form
  const [regData, setRegData] = useState({ username: '', email: '', password: '', fullName: '', nik: '' })
  const [regError, setRegError] = useState('')
  const [regSuccess, setRegSuccess] = useState(false)

  useEffect(() => {
    const accounts = getRememberedAccounts()
    setRememberedAccounts(accounts)
    if (accounts.length > 0) setLoginMode('remembered')
  }, [])

  const handleLogin = useCallback(async (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!credential.trim() || !password.trim()) {
      setError('Please fill in all fields')
      return
    }
    setLoading(true)
    setError('')

    // Get computer name via browser (best-effort)
    let computerName: string | undefined
    try {
      // This is a heuristic — real computer name needs a native agent
      computerName = (navigator as any).userAgentData?.platform || navigator.platform || undefined
    } catch {}

    // Add custom header for computer name
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(computerName ? { 'X-Computer-Name': computerName } : {}),
      },
      body: JSON.stringify({ method: mode, credential: credential.trim(), password, rememberMe }),
    })

    const data = await res.json()
    setLoading(false)

    if (!data.success) {
      setError(data.error || 'Login failed')
      return
    }

    if (rememberMe && data.data?.user) {
      saveRememberedAccount({
        userId: data.data.user.id,
        username: data.data.user.username,
        email: data.data.user.email,
        fullName: data.data.user.fullName,
        avatar: data.data.user.avatar,
      })
    }

    router.push('/dashboard')
  }, [credential, password, mode, rememberMe, router])

  const handleQuickLogin = useCallback(async (account: RememberedAccount) => {
    setCredential(account.username)
    setLoginMode('credentials')
    // Pre-fill; user still needs to enter password for security
  }, [])

  const handleRegister = useCallback(async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setRegError('')

    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(regData),
    })
    const data = await res.json()
    setLoading(false)

    if (!data.success) {
      setRegError(data.error || 'Registration failed')
      return
    }
    setRegSuccess(true)
  }, [regData])

  return (
    <div className="tech-bg" style={{
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '24px 16px',
    }}>
      {/* Scan line effect */}
      <div className="scanline" />

      {/* Header bar */}
      <div style={{
        position: 'fixed', top: 0, left: 0, right: 0,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '14px 24px',
        borderBottom: '1px solid var(--border-subtle)',
        background: 'var(--bg-glass)',
        backdropFilter: 'blur(20px)',
        zIndex: 50,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 32, height: 32, borderRadius: 8,
            background: 'var(--accent-primary)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Shield size={18} color="white" strokeWidth={2} />
          </div>
          <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)' }}>
            SSO Portal
          </span>
        </div>
        <ThemeToggle />
      </div>

      {/* Main card */}
      <div className="card animate-fadeInUp" style={{
        width: '100%', maxWidth: 420,
        padding: 0,
        overflow: 'hidden',
        marginTop: 60,
      }}>
        {/* Card header */}
        <div style={{
          padding: '28px 32px 20px',
          borderBottom: '1px solid var(--border-subtle)',
          background: 'var(--bg-input)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
            <div style={{
              width: 40, height: 40, borderRadius: 10,
              background: 'var(--accent-subtle)',
              border: '1px solid var(--border-focus)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <Shield size={20} color="var(--accent-primary)" />
            </div>
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.1rem', color: 'var(--text-primary)' }}>
                {loginMode === 'register' ? 'Create Account' : 'Welcome back'}
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-tertiary)', marginTop: 1 }}>
                {loginMode === 'register' ? 'Pending admin approval after registration' : 'Sign in to your workspace'}
              </div>
            </div>
          </div>
        </div>

        <div style={{ padding: '24px 32px 28px' }}>

          {/* ── REMEMBERED ACCOUNTS ─────────────────────────────── */}
          {loginMode === 'remembered' && !regSuccess && (
            <div className="animate-fadeIn">
              <div style={{ marginBottom: 12, fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                Saved Accounts
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
                {rememberedAccounts.map(account => (
                  <div
                    key={account.userId}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 12,
                      padding: '12px 14px',
                      borderRadius: 12,
                      border: '1px solid var(--border-default)',
                      background: 'var(--bg-input)',
                      cursor: 'pointer',
                      transition: 'all 0.15s',
                    }}
                    onClick={() => handleQuickLogin(account)}
                    onMouseEnter={e => {
                      const el = e.currentTarget
                      el.style.borderColor = 'var(--border-focus)'
                      el.style.background = 'var(--accent-subtle)'
                    }}
                    onMouseLeave={e => {
                      const el = e.currentTarget
                      el.style.borderColor = 'var(--border-default)'
                      el.style.background = 'var(--bg-input)'
                    }}
                  >
                    <div style={{
                      width: 36, height: 36, borderRadius: 10,
                      background: 'var(--accent-primary)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontFamily: 'var(--font-display)',
                      fontWeight: 700, fontSize: '0.95rem', color: 'white',
                      flexShrink: 0,
                    }}>
                      {account.fullName[0]?.toUpperCase()}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 500, fontSize: '0.9rem', color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {account.fullName}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-tertiary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {account.email}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <ChevronRight size={16} color="var(--text-tertiary)" />
                      <button
                        onClick={e => {
                          e.stopPropagation()
                          removeRememberedAccount(account.userId)
                          const updated = getRememberedAccounts()
                          setRememberedAccounts(updated)
                          if (updated.length === 0) setLoginMode('credentials')
                        }}
                        style={{
                          background: 'none', border: 'none', cursor: 'pointer',
                          color: 'var(--text-tertiary)', padding: 2, display: 'flex',
                          borderRadius: 4,
                        }}
                        title="Remove account"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setLoginMode('credentials')}>
                  <Plus size={15} /> Use another account
                </button>
              </div>
            </div>
          )}

          {/* ── LOGIN FORM ────────────────────────────────────────── */}
          {loginMode === 'credentials' && !regSuccess && (
            <form onSubmit={handleLogin} className="animate-fadeIn">
              {/* Mode toggle: Username / NIK */}
              <div style={{
                display: 'flex',
                background: 'var(--bg-input)',
                borderRadius: 10, padding: 4,
                marginBottom: 20,
                border: '1px solid var(--border-subtle)',
              }}>
                {(['username', 'nik'] as const).map(m => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => { setMode(m); setCredential(''); setError('') }}
                    style={{
                      flex: 1, padding: '8px 0',
                      borderRadius: 7, border: 'none',
                      background: mode === m ? 'var(--bg-surface)' : 'transparent',
                      color: mode === m ? 'var(--accent-primary)' : 'var(--text-tertiary)',
                      fontWeight: mode === m ? 600 : 400,
                      fontSize: '0.85rem',
                      cursor: 'pointer',
                      transition: 'all 0.2s',
                      boxShadow: mode === m ? 'var(--shadow-sm)' : 'none',
                    }}
                  >
                    {m === 'username' ? '👤 Username' : '🪪 NIK'}
                  </button>
                ))}
              </div>

              {/* Credential input */}
              <div style={{ marginBottom: 14 }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  {mode === 'username' ? 'Username or Email' : 'NIK (16 Digit)'}
                </label>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }}>
                    {mode === 'username' ? <User size={16} /> : <Hash size={16} />}
                  </span>
                  <input
                    className="input"
                    style={{ paddingLeft: 38 }}
                    type={mode === 'nik' ? 'text' : 'text'}
                    placeholder={mode === 'username' ? 'username or email' : '0000000000000000'}
                    value={credential}
                    onChange={e => setCredential(e.target.value)}
                    maxLength={mode === 'nik' ? 16 : undefined}
                    autoComplete="username"
                    required
                  />
                </div>
              </div>

              {/* Password */}
              <div style={{ marginBottom: 18 }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  Password
                </label>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }}>
                    <Lock size={16} />
                  </span>
                  <input
                    className="input"
                    style={{ paddingLeft: 38, paddingRight: 42 }}
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Your password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(s => !s)}
                    style={{
                      position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                      background: 'none', border: 'none', cursor: 'pointer',
                      color: 'var(--text-tertiary)', display: 'flex', padding: 2,
                    }}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {/* Remember me */}
              <label style={{
                display: 'flex', alignItems: 'center', gap: 8,
                cursor: 'pointer', marginBottom: 18,
                fontSize: '0.875rem', color: 'var(--text-secondary)',
              }}>
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={e => setRememberMe(e.target.checked)}
                  style={{ width: 15, height: 15, accentColor: 'var(--accent-primary)', cursor: 'pointer' }}
                />
                Remember this account
              </label>

              {/* Error */}
              {error && (
                <div style={{
                  marginBottom: 14, padding: '10px 14px',
                  background: 'var(--danger-bg)', color: 'var(--danger)',
                  borderRadius: 8, fontSize: '0.875rem',
                  border: '1px solid rgba(220,38,38,0.2)',
                }}>
                  {error}
                </div>
              )}

              {/* Submit */}
              <button className="btn btn-primary" type="submit" disabled={loading} style={{ width: '100%', height: 44 }}>
                {loading
                  ? <><Loader2 size={16} className="animate-spin" /> Signing in...</>
                  : <><LogIn size={16} /> Sign in</>
                }
              </button>

              {rememberedAccounts.length > 0 && (
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ width: '100%', marginTop: 8 }}
                  onClick={() => setLoginMode('remembered')}
                >
                  Back to saved accounts
                </button>
              )}
            </form>
          )}

          {/* ── REGISTER FORM ─────────────────────────────────────── */}
          {loginMode === 'register' && !regSuccess && (
            <form onSubmit={handleRegister} className="animate-fadeIn">
              {[
                { key: 'fullName', label: 'Full Name', type: 'text', placeholder: 'John Doe' },
                { key: 'username', label: 'Username', type: 'text', placeholder: 'johndoe' },
                { key: 'email', label: 'Email', type: 'email', placeholder: 'john@example.com' },
                { key: 'nik', label: 'NIK (optional)', type: 'text', placeholder: '16-digit NIK' },
                { key: 'password', label: 'Password', type: 'password', placeholder: 'Min 8 chars, A-z + number' },
              ].map(field => (
                <div key={field.key} style={{ marginBottom: 13 }}>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 5 }}>
                    {field.label}
                  </label>
                  <input
                    className="input"
                    type={field.type}
                    placeholder={field.placeholder}
                    value={(regData as any)[field.key]}
                    onChange={e => setRegData(d => ({ ...d, [field.key]: e.target.value }))}
                    maxLength={field.key === 'nik' ? 16 : undefined}
                    required={field.key !== 'nik'}
                  />
                </div>
              ))}

              {regError && (
                <div style={{
                  marginBottom: 14, padding: '10px 14px',
                  background: 'var(--danger-bg)', color: 'var(--danger)',
                  borderRadius: 8, fontSize: '0.875rem',
                }}>
                  {regError}
                </div>
              )}

              <button className="btn btn-primary" type="submit" disabled={loading} style={{ width: '100%', height: 44, marginTop: 4 }}>
                {loading ? <><Loader2 size={16} className="animate-spin" /> Registering...</> : 'Create Account'}
              </button>
            </form>
          )}

          {/* ── REGISTER SUCCESS ─────────────────────────────────── */}
          {regSuccess && (
            <div className="animate-fadeIn" style={{ textAlign: 'center', padding: '8px 0' }}>
              <div style={{ fontSize: '2.5rem', marginBottom: 12 }}>✅</div>
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.1rem', color: 'var(--text-primary)', marginBottom: 8 }}>
                Registration Submitted!
              </div>
              <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: 20 }}>
                Your account is pending approval from the SSO administrator. You'll be able to sign in once approved.
              </div>
              <button className="btn btn-secondary" onClick={() => { setLoginMode('credentials'); setRegSuccess(false) }}>
                Back to Login
              </button>
            </div>
          )}

          {/* ── FOOTER ────────────────────────────────────────────── */}
          {!regSuccess && (
            <div style={{
              marginTop: 20,
              paddingTop: 16,
              borderTop: '1px solid var(--border-subtle)',
              textAlign: 'center',
              fontSize: '0.85rem',
              color: 'var(--text-tertiary)',
            }}>
              {loginMode === 'register' ? (
                <>Already have an account? {' '}
                  <button style={{ background: 'none', border: 'none', color: 'var(--accent-primary)', cursor: 'pointer', fontWeight: 600, padding: 0 }}
                    onClick={() => setLoginMode('credentials')}>
                    Sign in
                  </button>
                </>
              ) : (
                <>Don't have an account? {' '}
                  <button style={{ background: 'none', border: 'none', color: 'var(--accent-primary)', cursor: 'pointer', fontWeight: 600, padding: 0 }}
                    onClick={() => setLoginMode('register')}>
                    Register
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <div style={{ marginTop: 24, fontSize: '0.75rem', color: 'var(--text-tertiary)', textAlign: 'center' }}>
        <span style={{ fontFamily: 'var(--font-mono)' }}>SSO Portal v1.0</span>
        {' · '}Protected by multi-layer security
      </div>
    </div>
  )
}
