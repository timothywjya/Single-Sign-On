// src/lib/validation/schemas.ts
import { z } from 'zod'
import { AppError } from '@/lib/errors/AppError'

// ─── Reusable primitives ─────────────────────────────────────────────────────
const usernameField = z.string().min(3).max(30).regex(/^[a-zA-Z0-9_]+$/, 'Letters, numbers, underscores only')
const emailField    = z.string().email('Invalid email address')
const passwordField = z.string().min(8)
  .regex(/[A-Z]/, 'Must contain uppercase')
  .regex(/[a-z]/, 'Must contain lowercase')
  .regex(/\d/,    'Must contain a number')
const nikField      = z.string().length(16).regex(/^\d+$/, 'Must be 16 digits')
const slugField     = z.string().min(2).max(50).regex(/^[a-z0-9-]+$/, 'Lowercase, numbers, hyphens only')
const urlField      = z.string().url('Must be a valid URL')

// ─── Auth ─────────────────────────────────────────────────────────────────────
export const loginSchema = z.object({
  method:     z.enum(['username', 'nik']).default('username'),
  credential: z.string().min(1).max(100),
  password:   z.string().min(1).max(128),
  rememberMe: z.boolean().optional().default(false),
})

export const registerSchema = z.object({
  username: usernameField,
  email:    emailField,
  password: passwordField,
  fullName: z.string().min(2).max(100),
  nik:      nikField.optional(),
})

export const changePasswordSchema = z
  .object({ currentPassword: z.string().min(1), newPassword: passwordField, confirmPassword: z.string() })
  .refine(d => d.newPassword === d.confirmPassword, { message: 'Passwords do not match', path: ['confirmPassword'] })
  .refine(d => d.currentPassword !== d.newPassword, { message: 'New password must differ from current', path: ['newPassword'] })

// ─── Admin ────────────────────────────────────────────────────────────────────
export const approvalSchema    = z.object({ action: z.enum(['approve', 'reject']), reason: z.string().max(500).optional() })
export const assignRoleSchema  = z.object({ appId: z.string().uuid(), roleId: z.string().uuid() })

// ─── Application ──────────────────────────────────────────────────────────────
export const createAppSchema = z.object({
  name:          z.string().min(2).max(100),
  slug:          slugField,
  description:   z.string().max(500).optional(),
  redirectUris:  z.array(urlField).min(1, 'At least one redirect URI required'),
  allowedScopes: z.array(z.string()).default(['openid', 'profile', 'email']),
  nikLoginUrl:   urlField.optional(),
  logoUrl:       urlField.optional(),
})

// ─── Role ─────────────────────────────────────────────────────────────────────
export const createRoleSchema = z.object({
  name:        z.string().min(1).max(50).regex(/^[a-z0-9_]+$/),
  label:       z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  permissions: z.array(z.string().min(1).max(50)).default([]),
})

// ─── OAuth ────────────────────────────────────────────────────────────────────
export const oauthAuthorizeSchema = z.object({
  client_id:             z.string().min(1),
  redirect_uri:          urlField,
  response_type:         z.literal('code'),
  scope:                 z.string().default('openid profile email'),
  state:                 z.string().max(256).optional(),
  code_challenge:        z.string().max(128).optional(),
  code_challenge_method: z.enum(['S256', 'plain']).optional(),
})

export const oauthConsentSchema = z.object({
  client_id:             z.string().min(1),
  redirect_uri:          urlField,
  scope:                 z.string(),
  state:                 z.string().optional(),
  code_challenge:        z.string().optional(),
  code_challenge_method: z.enum(['S256', 'plain']).optional(),
})

// ─── Parse helper ─────────────────────────────────────────────────────────────
export function parseBody<T>(schema: z.ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data)
  if (!result.success) {
    throw AppError.validation(
      result.error.errors[0]?.message || 'Validation failed',
      result.error.errors.map(e => ({ field: e.path.join('.'), message: e.message })),
    )
  }
  return result.data
}

// ─── Inferred types ───────────────────────────────────────────────────────────
export type LoginInput    = z.infer<typeof loginSchema>
export type RegisterInput = z.infer<typeof registerSchema>
