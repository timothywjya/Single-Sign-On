// src/types/index.ts

export interface JwtPayload {
  sub: string           // userId
  username: string
  email: string
  fullName: string
  isSsoAdmin: boolean
  sessionId: string
  fingerprint: string   // hash of device fingerprint
  iat: number
  exp: number
  type: 'access' | 'refresh'
}

export interface TokenPair {
  accessToken: string
  refreshToken: string
  expiresIn: number     // seconds
  tokenType: 'Bearer'
}

export interface DeviceFingerprint {
  ip: string
  computerName?: string   // from X-Computer-Name header or user-agent
  userAgent: string
  hash: string
}

export interface AccountEntry {
  userId: string
  username: string
  email: string
  fullName: string
  avatar?: string
  isActive: boolean
  sessionToken?: string   // for remembered accounts
}

export interface UserWithRoles {
  id: string
  username: string
  email: string
  fullName: string
  avatar?: string
  isSsoAdmin: boolean
  approvalStatus: string
  appRoles: {
    appId: string
    appName: string
    appSlug: string
    roleName: string
    roleLabel: string
    permissions: string[]
  }[]
}

export interface LoginPayload {
  method: 'username' | 'nik'
  credential: string    // username or NIK
  password: string
  rememberMe?: boolean
  fingerprint?: DeviceFingerprint
}

export interface ApiResponse<T = unknown> {
  success: boolean
  data?: T
  error?: string
  message?: string
}
