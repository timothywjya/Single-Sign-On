'use client'
// src/components/layout/DashboardLayout.tsx
import { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  LayoutDashboard, Users, Shield, AppWindow, LogOut,
  ChevronDown, Menu, X, Settings, Activity, KeyRound,
  UserCircle,
} from 'lucide-react'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import { useAutoRefresh } from '@/lib/useAutoRefresh'
import { getRememberedAccounts, type RememberedAccount } from '@/lib/accounts'

interface NavItem {
  label: string
  href: string
  icon: React.ReactNode
  adminOnly?: boolean
}

const NAV: NavItem[] = [
  { label: 'Dashboard',    href: '/dashboard',        icon: <LayoutDashboard size={17} /> },
  { label: 'My Apps',      href: '/dashboard/apps',   icon: <AppWindow size={17} /> },
  { label: 'Sessions',     href: '/dashboard/sessions', icon: <KeyRound size={17} /> },
  { label: 'Profile',      href: '/dashboard/profile', icon: <UserCircle size={17} /> },
  { label: 'Users',        href: '/admin/users',       icon: <Users size={17} />, adminOnly: true },
  { label: 'Roles',        href: '/admin/roles',       icon: <Shield size={17} />, adminOnly: true },
  { label: 'Applications', href: '/admin/apps',        icon: <AppWindow size={17} />, adminOnly: true },
  { label: 'Activity Log', href: '/admin/activity',    icon: <Activity size={17} />, adminOnly: true },
]

export function DashboardLayout({ children, user }: {
  children: React.ReactNode
  user: { fullName: string; username: string; email: string; isSsoAdmin: boolean }
}) {
  const pathname = usePathname()
  const router = useRouter()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [savedAccounts, setSavedAccounts] = useState<RememberedAccount[]>([])

  useAutoRefresh({
    expiresIn: 900,
    onRefreshFailed: () => router.push('/login'),
  })

  useEffect(() => {
    setSavedAccounts(getRememberedAccounts())
  }, [])

  const handleLogout = async (sessionId?: string) => {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(sessionId ? { sessionId } : {}),
    })
    router.push('/login')
  }

  const navItems = NAV.filter(item => !item.adminOnly || user.isSsoAdmin)

  const Sidebar = () => (
    <aside style={{
      width: 240,
      minHeight: '100vh',
      background: 'var(--bg-surface)',
      borderRight: '1px solid var(--border-default)',
      display: 'flex',
      flexDirection: 'column',
      padding: '20px 12px',
      flexShrink: 0,
    }}>
      {/* Logo */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '4px 8px 20px' }}>
        <div style={{
          width: 32, height: 32, borderRadius: 8,
          background: 'var(--accent-primary)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <Shield size={18} color="white" />
        </div>
        <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1rem', color: 'var(--text-primary)' }}>
          SSO Portal
        </span>
      </div>

      {/* User block */}
      <div style={{
        padding: '12px',
        borderRadius: 12,
        background: 'var(--bg-input)',
        marginBottom: 20,
        border: '1px solid var(--border-subtle)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 36, height: 36, borderRadius: 9,
            background: 'var(--accent-primary)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontFamily: 'var(--font-display)', fontWeight: 700, color: 'white', fontSize: '0.95rem',
            flexShrink: 0,
          }}>
            {user.fullName[0]?.toUpperCase()}
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {user.fullName}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {user.isSsoAdmin ? '🔐 SSO Admin' : user.username}
            </div>
          </div>
        </div>

        {/* Account switcher */}
        {savedAccounts.length > 1 && (
          <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--border-subtle)' }}>
            <div style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>
              Switch account
            </div>
            {savedAccounts
              .filter(a => a.username !== user.username)
              .slice(0, 3)
              .map(account => (
                <Link
                  key={account.userId}
                  href={`/login?switch=${account.username}`}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 8,
                    padding: '6px 8px', borderRadius: 7,
                    textDecoration: 'none',
                    color: 'var(--text-secondary)',
                    fontSize: '0.8rem',
                    transition: 'background 0.15s',
                  }}
                  onMouseEnter={e => (e.currentTarget.style.background = 'var(--accent-subtle)')}
                  onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                >
                  <div style={{
                    width: 22, height: 22, borderRadius: 6,
                    background: 'var(--text-tertiary)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: 'var(--bg-surface)', fontSize: '0.7rem', fontWeight: 700, flexShrink: 0,
                  }}>
                    {account.fullName[0]?.toUpperCase()}
                  </div>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {account.fullName}
                  </span>
                </Link>
              ))
            }
          </div>
        )}
      </div>

      {/* Navigation */}
      {user.isSsoAdmin && (
        <div style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.06em', padding: '0 8px', marginBottom: 6 }}>
          General
        </div>
      )}
      <nav style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1 }}>
        {navItems.filter(i => !i.adminOnly).map(item => (
          <Link
            key={item.href}
            href={item.href}
            className={`nav-item ${pathname === item.href ? 'active' : ''}`}
          >
            {item.icon}
            {item.label}
          </Link>
        ))}

        {user.isSsoAdmin && (
          <>
            <div style={{ height: 16 }} />
            <div style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.06em', padding: '0 8px', marginBottom: 6 }}>
              Administration
            </div>
            {navItems.filter(i => i.adminOnly).map(item => (
              <Link
                key={item.href}
                href={item.href}
                className={`nav-item ${pathname.startsWith(item.href) ? 'active' : ''}`}
              >
                {item.icon}
                {item.label}
              </Link>
            ))}
          </>
        )}
      </nav>

      {/* Logout */}
      <div style={{ paddingTop: 12, borderTop: '1px solid var(--border-subtle)', marginTop: 8 }}>
        <button
          onClick={() => handleLogout()}
          className="nav-item"
          style={{ color: 'var(--danger)', width: '100%' }}
        >
          <LogOut size={17} />
          Sign out
        </button>
      </div>
    </aside>
  )

  return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      {/* Desktop sidebar */}
      <div style={{ display: 'none' }} className="md-sidebar">
        <Sidebar />
      </div>
      <div style={{ flexShrink: 0, width: 240 }} className="hidden md:flex">
        <Sidebar />
      </div>

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 50, display: 'flex' }}>
          <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.5)' }} onClick={() => setSidebarOpen(false)} />
          <div style={{ position: 'relative', zIndex: 1 }}>
            <Sidebar />
          </div>
        </div>
      )}

      {/* Main */}
      <div className="tech-bg" style={{ flex: 1, minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
        {/* Top bar */}
        <header style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '14px 24px',
          borderBottom: '1px solid var(--border-subtle)',
          background: 'var(--bg-glass)',
          backdropFilter: 'blur(20px)',
          position: 'sticky', top: 0, zIndex: 40,
        }}>
          <button
            onClick={() => setSidebarOpen(true)}
            style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex', padding: 4 }}
            className="md:hidden"
          >
            <Menu size={20} />
          </button>
          <div style={{ flex: 1 }} />
          <ThemeToggle />
        </header>

        {/* Page content */}
        <main style={{ flex: 1, padding: '28px 24px', maxWidth: 1200, width: '100%', margin: '0 auto' }}>
          {children}
        </main>
      </div>
    </div>
  )
}
