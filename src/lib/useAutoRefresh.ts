'use client'
// src/lib/useAutoRefresh.ts
import { useEffect, useRef, useCallback } from 'react'
import { useRouter } from 'next/navigation'

interface UseAutoRefreshOptions {
  expiresIn?: number       // seconds until access token expires
  refreshBuffer?: number   // seconds before expiry to refresh (default: 60)
  onRefreshFailed?: () => void
}

export function useAutoRefresh({
  expiresIn = 900,        // 15 minutes default
  refreshBuffer = 60,
  onRefreshFailed,
}: UseAutoRefreshOptions = {}) {
  const timerRef = useRef<NodeJS.Timeout | null>(null)
  const router = useRouter()

  const refresh = useCallback(async (): Promise<boolean> => {
    try {
      const res = await fetch('/api/auth/refresh', { method: 'POST' })
      if (!res.ok) {
        onRefreshFailed?.()
        return false
      }
      return true
    } catch {
      onRefreshFailed?.()
      return false
    }
  }, [onRefreshFailed])

  const scheduleRefresh = useCallback((secondsUntilExpiry: number) => {
    if (timerRef.current) clearTimeout(timerRef.current)
    const delay = Math.max(0, (secondsUntilExpiry - refreshBuffer) * 1000)
    timerRef.current = setTimeout(async () => {
      const ok = await refresh()
      if (ok) {
        // Schedule next refresh for another full cycle
        scheduleRefresh(expiresIn)
      }
    }, delay)
  }, [refresh, refreshBuffer, expiresIn])

  useEffect(() => {
    scheduleRefresh(expiresIn)
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [expiresIn, scheduleRefresh])

  // Also refresh on window focus if the tab was hidden for a while
  useEffect(() => {
    let hiddenAt: number | null = null

    const onVisibilityChange = () => {
      if (document.hidden) {
        hiddenAt = Date.now()
      } else if (hiddenAt && Date.now() - hiddenAt > refreshBuffer * 1000) {
        refresh().then(ok => {
          if (!ok) router.push('/login')
        })
      }
    }

    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => document.removeEventListener('visibilitychange', onVisibilityChange)
  }, [refresh, refreshBuffer, router])

  return { refresh }
}
