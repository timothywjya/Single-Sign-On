// Patch: add tokenExpiresAt to Session for better tracking
// Run: npx prisma migrate dev --name add_session_tracking

// This is a migration patch — append to existing schema or run as migration

// Add to Session model:
//   tokenExpiresAt  DateTime?   // when the current access token expires
//   lastIpAddress   String?     // track IP changes
//   loginMethod     String?     // how user logged in: "password", "nik", "oauth"

// Add to Application model (already in schema, just confirming):
//   nikLoginUrl     String?     // per-app NIK login URL ✅ already present

// ─── Migration SQL (run manually if needed) ───────────────────────────────────
/*
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS token_expires_at TIMESTAMPTZ;
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS last_ip_address  VARCHAR(45);
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS login_method     VARCHAR(20);

-- Index for faster session lookups
CREATE INDEX IF NOT EXISTS idx_sessions_user_active  ON sessions(user_id, is_active);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at   ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_token  ON refresh_tokens(token);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user   ON refresh_tokens(user_id, is_revoked);
CREATE INDEX IF NOT EXISTS idx_auth_codes_code       ON authorization_codes(code);
CREATE INDEX IF NOT EXISTS idx_login_history_user    ON login_history(user_id, created_at DESC);
*/

// ─── Performance indexes (add to schema.prisma @@index blocks) ───────────────
/*
model Session {
  @@index([userId, isActive])
  @@index([expiresAt])
}

model RefreshToken {
  @@index([userId, isRevoked])
  @@index([expiresAt])
}

model LoginHistory {
  @@index([userId, createdAt(sort: Desc)])
  @@index([ipAddress])
}

model AuthorizationCode {
  @@index([userId])
  @@index([expiresAt])
}
*/

export {}
