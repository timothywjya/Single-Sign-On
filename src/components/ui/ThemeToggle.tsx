'use client'
// src/components/ui/ThemeToggle.tsx
import { useTheme } from '@/components/layout/ThemeProvider'
import { Sun, Moon } from 'lucide-react'

export function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, toggleTheme } = useTheme()

  return (
    <button
      onClick={toggleTheme}
      className={className}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 38,
        height: 38,
        borderRadius: 10,
        border: '1px solid var(--border-default)',
        background: 'var(--bg-input)',
        color: 'var(--text-secondary)',
        cursor: 'pointer',
        transition: 'all 0.2s ease',
      }}
      onMouseEnter={e => {
        const el = e.currentTarget
        el.style.background = 'var(--accent-subtle)'
        el.style.color = 'var(--accent-primary)'
        el.style.borderColor = 'var(--border-focus)'
      }}
      onMouseLeave={e => {
        const el = e.currentTarget
        el.style.background = 'var(--bg-input)'
        el.style.color = 'var(--text-secondary)'
        el.style.borderColor = 'var(--border-default)'
      }}
      aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
      title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
    >
      {theme === 'dark'
        ? <Sun size={17} strokeWidth={1.8} />
        : <Moon size={17} strokeWidth={1.8} />
      }
    </button>
  )
}
