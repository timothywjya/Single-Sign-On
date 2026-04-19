'use client'
// src/lib/accounts.ts
// Multi-account manager — stores remembered accounts in localStorage (no tokens, just metadata)

export interface RememberedAccount {
  userId: string
  username: string
  email: string
  fullName: string
  avatar?: string
  lastUsed: string   // ISO date
}

const STORAGE_KEY = 'sso_remembered_accounts'

export function getRememberedAccounts(): RememberedAccount[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

export function saveRememberedAccount(account: Omit<RememberedAccount, 'lastUsed'>) {
  const accounts = getRememberedAccounts()
  const idx = accounts.findIndex(a => a.userId === account.userId)
  const entry: RememberedAccount = { ...account, lastUsed: new Date().toISOString() }
  if (idx >= 0) {
    accounts[idx] = entry
  } else {
    accounts.unshift(entry)
  }
  // Keep max 5 accounts
  localStorage.setItem(STORAGE_KEY, JSON.stringify(accounts.slice(0, 5)))
}

export function removeRememberedAccount(userId: string) {
  const accounts = getRememberedAccounts().filter(a => a.userId !== userId)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(accounts))
}

export function clearAllRememberedAccounts() {
  localStorage.removeItem(STORAGE_KEY)
}

// Touch to update lastUsed
export function touchAccount(userId: string) {
  const accounts = getRememberedAccounts()
  const idx = accounts.findIndex(a => a.userId === userId)
  if (idx >= 0) {
    accounts[idx].lastUsed = new Date().toISOString()
    localStorage.setItem(STORAGE_KEY, JSON.stringify(accounts))
  }
}
