# SSO Portal — Next.js + PostgreSQL

Sistem Single Sign-On (SSO) enterprise dengan fitur multi-account, role per aplikasi,
auto-refresh token, dan tema Technology light/dark.

---

## 🚀 Quick Start

### 1. Prerequisites
- Node.js 18+
- PostgreSQL 14+
- npm / yarn / pnpm

### 2. Install dependencies
```bash
npm install
```

### 3. Setup environment
```bash
cp .env.local.example .env.local
# Edit .env.local dengan kredensial database dan secret JWT Anda
```

Generate JWT secrets yang kuat:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"
```

### 4. Setup database
```bash
# Buat database PostgreSQL
createdb sso_db

# Push schema & generate client
npx prisma migrate dev --name init

# Seed data awal (admin user + sample apps)
npm run db:seed
```

### 5. Run development server
```bash
npm run dev
```

Buka http://localhost:3000

---

## 🔐 Default Credentials

```
Username : admin
Password : Admin@SSO2024!
```

---

## 📁 Project Structure

```
src/
├── app/
│   ├── api/
│   │   ├── auth/
│   │   │   ├── login/        POST  — Login username/NIK
│   │   │   ├── register/     POST  — Register (pending approval)
│   │   │   ├── refresh/      POST  — Auto-refresh access token
│   │   │   ├── logout/       POST  — Logout one/all sessions
│   │   │   ├── me/           GET   — Current user + app roles
│   │   │   └── sessions/     GET/DELETE — Session management
│   │   └── admin/
│   │       ├── users/        GET/POST — User management
│   │       │   └── [id]/
│   │       │       ├── approve/  POST — Approve/reject registration
│   │       │       └── roles/    PUT/DELETE — Assign app roles
│   │       ├── apps/         GET/POST — Application management
│   │       │   └── [id]/roles/  GET/POST — Roles per app
│   │       └── roles/        SSO global roles
│   ├── login/                Login page
│   ├── dashboard/            User dashboard
│   │   ├── apps/             My applications
│   │   └── sessions/         Active sessions
│   └── admin/
│       ├── users/            User management
│       ├── apps/             Application management
│       └── roles/            Role management
├── components/
│   ├── layout/
│   │   ├── ThemeProvider.tsx  Light/dark theme
│   │   └── DashboardLayout.tsx Sidebar layout
│   ├── ui/
│   │   └── ThemeToggle.tsx
│   ├── dashboard/
│   │   ├── DashboardHome.tsx
│   │   └── SessionsClient.tsx
│   └── admin/
│       ├── AdminUsersClient.tsx
│       ├── AdminAppsClient.tsx
│       └── AdminRolesClient.tsx
├── lib/
│   ├── prisma.ts          DB client singleton
│   ├── auth.ts            Login, logout, refresh logic
│   ├── token.ts           JWT sign/verify + fingerprinting
│   ├── accounts.ts        Multi-account localStorage manager
│   └── useAutoRefresh.ts  Auto-refresh hook
└── middleware.ts           Route protection + auth injection
```

---

## 🔑 Token Security Architecture

```
Login Request
    ↓
Server validates credentials
    ↓
Creates: Session record (DB) + Access Token (JWT 15min) + Refresh Token (JWT 7d)
    ↓
Response:
  - Access Token  → httpOnly Cookie (inaccessible to JS)
  - Refresh Token → httpOnly Cookie (path=/api/auth/refresh only)
  - User data     → Response body (no tokens)
    ↓
Client stores only account metadata in localStorage (name, email, avatar)
NO tokens in localStorage/sessionStorage
```

### Auto-refresh flow:
- Every 14 minutes, client calls `/api/auth/refresh`
- Old refresh token is immediately **revoked** (token rotation)
- New access + refresh tokens are issued
- On tab focus after >60s hidden: refresh triggered automatically

---

## 👤 Multi-Account System (Google-style)

- Login dengan beberapa akun
- Saved accounts tampil di login screen (seperti Google Account Picker)
- Switch account dengan satu klik (tetap perlu password)
- Remove individual account dari saved list
- Logout satu session tanpa mempengaruhi sesi lain

---

## 🎭 Role-per-Application System

Satu user SSO bisa memiliki role berbeda di setiap aplikasi:

| User   | ERP System | CRM System | HRIS     |
|--------|-----------|------------|----------|
| Alice  | Admin     | Developer  | Viewer   |
| Bob    | Viewer    | Supervisor | Manager  |

Role di-encode dalam JWT token. Aplikasi klien cukup verifikasi token
dan baca field `appRoles` untuk mengetahui permission user.

---

## 🌐 Integrasi Aplikasi Lain (OAuth2 / JWT)

Untuk aplikasi klien yang ingin memverifikasi token SSO:

```javascript
// Di aplikasi klien — verifikasi token
const response = await fetch('https://sso.yourcompany.com/api/auth/me', {
  headers: { 'Authorization': `Bearer ${accessToken}` }
})
const { data: user } = await response.json()

// user.appRoles berisi role user di aplikasi Anda
const myAppRole = user.appRoles.find(r => r.appSlug === 'your-app-slug')
console.log(myAppRole?.roleName) // 'manager', 'developer', dll
```

---

## 🖥️ Computer Name / IP Fingerprinting

### Cara kerja:
1. **IP Address**: diambil dari `X-Forwarded-For` / `X-Real-IP` header
2. **Computer Name**: dikirim client via header `X-Computer-Name`
3. **User Agent**: dari browser

Fingerprint = SHA256(IP + computerName + userAgent_prefix)

### Mode:
- **`relaxed`** (default): fingerprint disimpan sebagai audit trail, tidak memblokir login
- **`strict`**: fingerprint harus cocok persis (bisa false-positive untuk IP dinamis/VPN)

### Cara kirim computer name dari browser:
```javascript
// Browser tidak bisa akses nama komputer secara native.
// Gunakan salah satu:

// Option 1: User-input saat login
const computerName = prompt('Device name:') || navigator.platform

// Option 2: Electron app (akses OS)
const { hostname } = require('os')
fetch('/api/auth/login', {
  headers: { 'X-Computer-Name': hostname() }
})

// Option 3: Chrome Extension
chrome.system.network.getNetworkInterfaces(interfaces => {
  // ambil hostname
})
```

---

## 📦 Deployment

### Docker Compose
```yaml
version: '3.8'
services:
  db:
    image: postgres:16
    environment:
      POSTGRES_DB: sso_db
      POSTGRES_USER: sso_user
      POSTGRES_PASSWORD: your_password
    volumes:
      - pgdata:/var/lib/postgresql/data
    ports:
      - "5432:5432"

  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      DATABASE_URL: postgresql://sso_user:your_password@db:5432/sso_db
      JWT_ACCESS_SECRET: your_secret_here
      JWT_REFRESH_SECRET: your_refresh_secret_here
    depends_on:
      - db

volumes:
  pgdata:
```

### Dockerfile
```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx prisma generate
RUN npm run build
EXPOSE 3000
CMD ["npm", "start"]
```

---

## 🔒 Security Checklist

- [x] Tokens disimpan di httpOnly cookies (tidak accessible via JS)
- [x] Refresh token cookie path dibatasi ke `/api/auth/refresh`
- [x] Token rotation — refresh token langsung direvoke setelah digunakan
- [x] Device fingerprinting (IP + computer name + user agent)
- [x] Bcrypt password hashing (cost factor 12)
- [x] Registration approval workflow
- [x] Session management per device
- [x] Login history audit trail
- [x] Rate limiting recommended (tambahkan upstash/redis)
- [ ] Email notifikasi login baru (tambahkan nodemailer/resend)
- [ ] 2FA/TOTP (tambahkan otplib)
- [ ] CSRF protection (sudah di-handle Next.js via SameSite cookie)

---

## 🛠️ Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Build for production |
| `npm run start` | Start production server |
| `npm run db:generate` | Regenerate Prisma client |
| `npm run db:push` | Push schema changes |
| `npm run db:migrate` | Run migrations |
| `npm run db:seed` | Seed initial data |
| `npm run db:studio` | Open Prisma Studio |
