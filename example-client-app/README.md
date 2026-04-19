/**
 * example-client-app/README.md
 * 
 * Example application showing full SSO integration.
 * This is a standalone Next.js app that connects to the SSO Portal.
 */

# Example Client App

A minimal Next.js app demonstrating full SSO integration.

## Setup

```bash
# 1. Copy sso-client.ts and sso-server-auth.ts from the SSO project
#    into your app's src/lib/

# 2. Create .env.local
SSO_ISSUER=http://localhost:3000
SSO_CLIENT_ID=<your-client-id-from-sso-admin>
SSO_CLIENT_SECRET=<your-client-secret-from-sso-admin>
APP_URL=http://localhost:3001
NEXTAUTH_SECRET=any-random-string
```

## File structure

```
src/
├── app/
│   ├── auth/
│   │   ├── login/route.ts      → Starts OAuth flow
│   │   ├── callback/route.ts   → Handles SSO redirect
│   │   └── logout/route.ts     → Clears session
│   ├── api/
│   │   └── protected/route.ts  → Protected API example
│   ├── dashboard/page.tsx      → Protected page showing user + role
│   └── page.tsx                → Public home page
└── lib/
    ├── sso-client.ts           → (copied from SSO project)
    ├── sso-server-auth.ts      → (copied from SSO project)
    └── session.ts              → Simple cookie session
```
