<div align="center">

# 🛡️ Enterprise Security Admin Dashboard

A modern, security-first admin dashboard built with Next.js 16, deployed on Cloudflare Workers with Turso edge database.

[![Live Demo](https://img.shields.io/badge/Live_Demo-Deployed-00C853?style=for-the-badge&logo=cloudflare&logoColor=white)](https://admin-dashboard.muaddhalsway.workers.dev)
[![Security Score](https://img.shields.io/badge/Security_Score-100%2F100_A+-4CAF50?style=for-the-badge&logo=security&logoColor=white)](#-security-score)
[![License](https://img.shields.io/badge/License-MIT-2196F3?style=for-the-badge)](#)

---

## 🚀 Tech Stack

<div align="center">

| Category | Technology | Badge |
|----------|------------|-------|
| **Framework** | Next.js 16 | ![Next.js](https://img.shields.io/badge/Next.js-16.2.11-000000?style=flat-square&logo=next.js&logoColor=white) |
| **React** | React 19 | ![React](https://img.shields.io/badge/React-19.2.4-61DAFB?style=flat-square&logo=react&logoColor=black) |
| **Language** | TypeScript 5 | ![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=flat-square&logo=typescript&logoColor=white) |
| **Database** | Turso (LibSQL) | ![Turso](https://img.shields.io/badge/Turso-LibSQL-4FF8D4?style=flat-square&logo=sqlite&logoColor=white) |
| **Auth** | Custom JWT | ![JWT](https://img.shields.io/badge/JWT-HS256-D0021B?style=flat-square&logo=json-web-tokens&logoColor=white) |
| **2FA** | TOTP (otplib) | ![2FA](https://img.shields.io/badge/2FA-TOTP-FF6D00?style=flat-square&logo=google-authenticator&logoColor=white) |
| **Password** | bcryptjs | ![bcrypt](https://img.shields.io/badge/bcrypt-12_Rounds-3F51B5?style=flat-square&logo=bcrypt&logoColor=white) |
| **UI** | Radix UI + shadcn | ![Radix](https://img.shields.io/badge/Radix_UI-Components-161618?style=flat-square&logo=radixui&logoColor=white) |
| **Styling** | Tailwind CSS | ![Tailwind](https://img.shields.io/badge/Tailwind_CSS-3.x-06B6D4?style=flat-square&logo=tailwind-css&logoColor=white) |
| **Icons** | Lucide React | ![Lucide](https://img.shields.io/badge/Lucide-Icons-2E3440?style=flat-square&logo=lucide&logoColor=white) |
| **Validation** | Zod | ![Zod](https://img.shields.io/badge/Zod-Schema-3068B7?style=flat-square&logo=zod&logoColor=white) |
| **Deployment** | Cloudflare Workers | ![Cloudflare](https://img.shields.io/badge/Cloudflare_Workers-F48120?style=flat-square&logo=cloudflare&logoColor=white) |

</div>

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                      Cloudflare Workers                         │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │                    Edge Middleware                         │  │
│  │  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────────────┐ │  │
│  │  │   WAF   │ │  Rate   │ │   Geo   │ │ Request Signing │ │  │
│  │  │ (SQLi,  │ │ Limiting│ │ Blocking│ │   Validation    │ │  │
│  │  │  XSS,   │ │         │ │         │ │                 │ │  │
│  │  │  CmdI)  │ │         │ │         │ │                 │ │  │
│  │  └─────────┘ └─────────┘ └─────────┘ └─────────────────┘ │  │
│  └───────────────────────────────────────────────────────────┘  │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │                   Next.js 16 (App Router)                  │  │
│  │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────────┐ │  │
│  │  │  Auth    │ │ Security │ │  Audit   │ │   Dashboard  │ │  │
│  │  │  (JWT,   │ │  (2FA,   │ │  Logs    │ │   (Users,    │ │  │
│  │  │  RBAC)   │ │  WAF)    │ │          │ │   Settings)  │ │  │
│  │  └──────────┘ └──────────┘ └──────────┘ └──────────────┘ │  │
│  └───────────────────────────────────────────────────────────┘  │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │                  Turso (LibSQL Edge)                       │  │
│  │  ┌──────┐ ┌──────────┐ ┌───────┐ ┌─────────┐ ┌────────┐ │  │
│  │  │Users │ │Sessions  │ │ Audit │ │ Devices │ │ Tokens │ │  │
│  │  └──────┘ └──────────┘ └───────┘ └─────────┘ └────────┘ │  │
│  └───────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🔐 Security Features

### Authentication & Authorization
| Feature | Description |
|---------|-------------|
| JWT Authentication | HS256 signed tokens via Web Crypto API |
| 24-Hour Token Expiry | Automatic session expiration |
| Refresh Token Rotation | Token family tracking with reuse detection |
| Two-Factor Authentication | TOTP-based 2FA with backup codes |
| RBAC System | 5 roles: SUPER_ADMIN, ADMIN, MANAGER, EDITOR, SUPPORT |
| Permission-Based Access | Granular permission checks on all endpoints |
| Account Lockout | Auto-lock after 5 failed attempts (30-min duration) |
| Login Attempt Tracking | Full history with risk scoring |

### Web Application Firewall (WAF)
| Threat | Detection |
|--------|-----------|
| SQL Injection | Pattern matching on URL, body, headers |
| XSS Attacks | Script tag, event handler, javascript: URI detection |
| Path Traversal | Directory traversal, /etc/passwd, /proc/self |
| Command Injection | Shell commands, backticks, $() substitution |
| Directory Enumeration | .env, .git, phpmyadmin, backup files |
| Scanner Detection | Nmap, Nikto, Burp Suite, sqlmap, etc. |
| Suspicious User-Agent | Empty or malformed UA strings |

### API Security
| Feature | Implementation |
|---------|----------------|
| Authentication Required | All 15+ API endpoints protected |
| CSRF Protection | Double-submit cookie pattern with HMAC signing |
| Rate Limiting | 100 req/min (API), 5/15 min (login) |
| Request Signing | HMAC-SHA256 signature validation |
| Request Size Limits | 1MB maximum payload |
| Input Validation | Zod schemas on all inputs |

### Data Security
| Feature | Implementation |
|---------|----------------|
| AES-256-GCM Encryption | Field-level encryption for sensitive data |
| Encryption in Transit | HTTPS enforced via HSTS |
| Secure Credential Storage | bcryptjs with 12 rounds |
| Environment Variables | Secrets stored in Cloudflare Workers |

### Monitoring & Threat Detection
| Feature | Description |
|---------|-------------|
| Real-Time Threat Monitor | Live security event dashboard |
| Anomaly Detection | Login velocity, impossible travel, unusual hours |
| Brute Force Detection | Automated blocking of attack patterns |
| Credential Stuffing Detection | Mass login attempt detection |
| IP Reputation Checking | Threat intelligence feed integration |
| VPN/Tor Detection | Proxy and anonymity network detection |

### Audit System
| Feature | Description |
|---------|-------------|
| Immutable Audit Logs | Blockchain-style hash chaining (SHA-256) |
| Tamper Detection | Cryptographic integrity verification |
| Comprehensive Tracking | Login, logout, password changes, role changes, API access |
| Integrity Verification | Real-time audit log validation |

### Security Scanning
| Feature | Description |
|---------|-------------|
| Dependency Scanning | NPM package vulnerability checks |
| Secret Scanning | 18 patterns (AWS, GitHub, Stripe, etc.) |
| Security Score Engine | 100-point scoring across 7 categories |
| Penetration Testing | 45+ checks (OWASP, PCI-DSS, GDPR, SOC2) |

### Backup & Recovery
| Feature | Description |
|---------|-------------|
| Automated Backups | SQL/JSON export with timestamp |
| Backup Integrity Verification | Table accessibility and data checks |
| Restore Verification | 8-point disaster recovery readiness check |

---

## 📊 Security Score Breakdown

| Category | Points | Items |
|----------|--------|-------|
| **Authentication** | 25/25 | 2FA (15), Backup Codes (5), Email (3), Password (2) |
| **Session Management** | 15/15 | Active (5), Timeout (5), HttpOnly (3), Secure (2) |
| **Password Security** | 10/10 | Age (5), Reuse (5) |
| **Device Management** | 10/10 | Known (5), Trust (5) |
| **Activity Monitoring** | 15/15 | History (5), Suspicious (5), Audit (5) |
| **API Security** | 15/15 | Auth (5), CSRF (5), Rate Limit (5) |
| **WAF Security** | 10/10 | SQLi (3), XSS (3), Path (2), Command (2) |
| **Total** | **100/100** | **Grade: A+** |

---

## 🚀 Getting Started

### Prerequisites

- Node.js 18+
- npm or yarn
- Turso account (for database)

### Installation

```bash
# Clone the repository
git clone https://github.com/yourusername/admin-dashboard.git
cd admin-dashboard

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env
# Edit .env with your configuration

# Run database migration
npx tsx scripts/migrate.ts

# Start development server
npm run dev
```

### Environment Variables

```env
# Database (Turso)
DATABASE_URL=libsql://your-db.turso.io
TURSO_AUTH_TOKEN=your-auth-token

# Authentication
JWT_SECRET=your-jwt-secret
CSRF_SECRET=your-csrf-secret
SESSION_MAX_AGE=86400

# Security
FIELD_ENCRYPTION_KEY=your-64-char-hex-key
REQUEST_SIGNING_KEY=your-request-signing-key
SEARCH_HASH_SALT=your-search-hash-salt

# Cloudflare Turnstile (optional)
TURNSTILE_SECRET_KEY=your-turnstile-secret
NEXT_PUBLIC_TURNSTILE_SITE_KEY=your-turnstile-site-key
```

---

## 📁 Project Structure

```
src/
├── app/
│   ├── (auth)/              # Auth pages (login, register)
│   ├── (dashboard)/         # Dashboard pages
│   │   ├── dashboard/       # Main dashboard
│   │   ├── users/           # User management
│   │   ├── security/        # Security center
│   │   ├── settings/        # System settings
│   │   └── audit-logs/      # Audit log viewer
│   └── api/                 # API routes
│       ├── auth/            # Authentication endpoints
│       ├── security/        # Security endpoints (15+)
│       ├── admin/           # Admin operations
│       ├── audit/           # Audit log queries
│       └── users/           # User CRUD
├── components/
│   ├── ui/                  # shadcn/ui components
│   ├── auth/                # Auth components
│   └── layout/              # Layout components
├── lib/
│   ├── security/            # 24 security modules
│   ├── auth.ts              # JWT authentication
│   ├── api-helpers.ts       # API middleware
│   └── validations.ts       # Zod schemas
├── db/
│   └── index.ts             # Turso database client
├── hooks/
│   └── use-auth.ts          # Auth React hook
└── middleware.ts             # Edge middleware (WAF, rate limiting)
```

---

## 🔑 Default Credentials

| Email | Password | Role |
|-------|----------|------|
| `admin@example.com` | `Admin123!@#` | SUPER_ADMIN |
| `sarah@example.com` | `User123!@#` | ADMIN |
| `mike@example.com` | `User123!@#` | MANAGER |
| `jane@example.com` | `User123!@#` | EDITOR |
| `bob@example.com` | `User123!@#` | SUPPORT |

> ⚠️ **Important**: Change these credentials before deploying to production!

---

## 🚀 Deployment

### Build for Cloudflare Workers

```bash
# Clean previous builds
Remove-Item -Path ".open-next" -Recurse -Force
Remove-Item -Path ".next" -Recurse -Force

# Build
npx opennextjs-cloudflare build

# Deploy
npx wrangler deploy
```

### Deployment Commands

```bash
# Full build and deploy
npm run build:deploy

# Or step by step
npm run build                    # Build Next.js app
npx opennextjs-cloudflare build # Bundle for Cloudflare
npx wrangler deploy              # Deploy to Workers
```

---

## 📚 API Endpoints

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/login` | Login, session check, logout |
| POST | `/api/auth/register` | User registration |
| GET | `/api/csrf` | Get CSRF token |

### Security
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET/POST | `/api/security/2fa` | 2FA management |
| GET | `/api/security/backup` | Database backup |
| GET | `/api/security/score` | Security score |
| GET | `/api/security/pentest` | Pentest checklist |
| GET | `/api/security/dependency-scan` | Dependency scan |
| GET | `/api/security/secret-scan` | Secret scanning |
| GET | `/api/security/threat-intelligence` | Threat feed |
| GET | `/api/security/anomaly-detection` | Anomaly detection |
| GET | `/api/security/monitoring` | System health |
| GET | `/api/security/devices` | Device management |
| GET | `/api/security/sessions` | Session management |
| GET | `/api/security/login-history` | Login history |
| GET | `/api/security/secrets` | Secret management |

### Admin
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/admin` | Admin overview |
| GET | `/api/users` | User management |
| GET | `/api/audit` | Audit logs |

---

## 🛡️ Security Headers

```
Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'
Strict-Transport-Security: max-age=31536000; includeSubDomains; preload
X-Frame-Options: DENY
X-Content-Type-Options: nosniff
X-XSS-Protection: 1; mode=block
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=()
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Resource-Policy: same-origin
Cross-Origin-Embedder-Policy: credentialless
```

---

## 📄 License

MIT License - see [LICENSE](LICENSE) for details.

---

<div align="center">

**Built with ❤️ using Next.js, Turso, and Cloudflare Workers**

[![Next.js](https://img.shields.io/badge/Next.js-16-black?style=for-the-badge&logo=next.js)](https://nextjs.org)
[![Turso](https://img.shields.io/badge/Turso-Database-4FF8D4?style=for-the-badge&logo=sqlite)](https://turso.tech)
[![Cloudflare](https://img.shields.io/badge/Cloudflare-Workers-F48120?style=for-the-badge&logo=cloudflare)](https://workers.cloudflare.com)

</div>
