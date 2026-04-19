'use client'
// src/app/oauth/error/page.tsx
import { useSearchParams } from 'next/navigation'
import { Suspense } from 'react'
import { AlertTriangle, ArrowLeft } from 'lucide-react'
import Link from 'next/link'

function ErrorContent() {
  const searchParams = useSearchParams()
  const error = searchParams.get('error') || 'unknown_error'
  const description = searchParams.get('error_description') || 'An unexpected error occurred'

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div className="card" style={{ maxWidth: 420, width: '100%', padding: '32px', textAlign: 'center' }}>
        <div style={{
          width: 56, height: 56, borderRadius: 14,
          background: 'var(--danger-bg)', border: '1px solid rgba(220,38,38,0.2)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          margin: '0 auto 16px',
        }}>
          <AlertTriangle size={26} color="var(--danger)" />
        </div>
        <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.2rem', color: 'var(--text-primary)', marginBottom: 8 }}>
          Authorization Error
        </h1>
        <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: 8 }}>{description}</p>
        <code style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)', fontFamily: 'var(--font-mono)' }}>{error}</code>
        <div style={{ marginTop: 24 }}>
          <Link href="/dashboard" className="btn btn-secondary" style={{ textDecoration: 'none' }}>
            <ArrowLeft size={15} /> Back to Dashboard
          </Link>
        </div>
      </div>
    </div>
  )
}

export default function OAuthErrorPage() {
  return (
    <Suspense><ErrorContent /></Suspense>
  )
}
