# Enalisis

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js Version](https://img.shields.io/badge/node-22.24.0-brightgreen)](https://nodejs.org/)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020?logo=cloudflare)](https://workers.cloudflare.com/)
[![Cloudflare Pages](https://img.shields.io/badge/Cloudflare-Pages-F38020?logo=cloudflare)](https://pages.cloudflare.com/)
[![D1 Database](https://img.shields.io/badge/Cloudflare-D1-00B4AB?logo=cloudflare)](https://developers.cloudflare.com/d1/)
[![R2 Storage](https://img.shields.io/badge/Cloudflare-R2-00B4AB?logo=cloudflare)](https://developers.cloudflare.com/r2/)
[![Tests](https://img.shields.io/badge/tests-passing-brightgreen)](enalisis/backend/workers/handlers)
[![Backend CI/CD](https://github.com/aryan-45/Enalisis-main/actions/workflows/ci-backend.yml/badge.svg)](https://github.com/aryan-45/Enalisis-main/actions/workflows/ci-backend.yml)
[![Frontend CI/CD](https://github.com/aryan-45/Enalisis-main/actions/workflows/ci-frontend.yml/badge.svg)](https://github.com/aryan-45/Enalisis-main/actions/workflows/ci-frontend.yml)

---

**Enalisis** is a production-grade, full-stack corporate website and employee operations platform for **trading & research solutions**. It combines a high-performance static frontend with a serverless Cloudflare Worker API backed by D1 (SQL), R2 (object storage), and KV (caching/rate-limiting). The platform includes:

- **Public Website** — Company showcase, services, products, newsletters, careers, publications, and bot-performance dashboard
- **Employee Portal** — Secure authentication, team directory, real-time chat, document management
- **Admin Dashboard API** — Full CRUD for all content, user management, audit logging, role-based access control

> **Live Demo**: https://website.enalisis.online

> **Cloudflare Pages URL**: https://enalisis-frontend-5iz.pages.dev

> **API Endpoint**: https://enalisis-api.enalisis.workers.dev/api
> **Health Check**: https://enalisis-api.enalisis.workers.dev/api/test

---

## Table of Contents

- [Architecture Overview](#architecture-overview)
- [Technology Stack](#technology-stack)
- [Key Features](#key-features)
- [Repository Structure](#repository-structure)
- [API Reference](#api-reference)
- [Prerequisites](#prerequisites)
- [Local Development](#local-development)
- [Environment Configuration](#environment-configuration)
- [Database Management](#database-management)
- [Deployment](#deployment)
- [CI/CD Pipeline](#cicd-pipeline)
- [Authentication & Security](#authentication--security)
- [Testing](#testing)
- [Production Checklist](#production-checklist)
- [Troubleshooting](#troubleshooting)
- [Contributing](#contributing)
- [License](#license)

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              CLIENT BROWSER                                 │
│  (Static HTML/CSS/JS served via Cloudflare Pages CDN)                       │
└─────────────────────────────────┬───────────────────────────────────────────┘
                                  │ HTTPS / JSON / HttpOnly Cookies
                                  ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                        CLOUDFLARE WORKER (API Router)                       │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐   │
│  │   Public     │  │  Employee    │  │    Admin     │  │   Forms      │   │
│  │  Handlers    │  │  Handlers    │  │  Handlers    │  │  Handlers    │   │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘   │
│         │                 │                 │                 │            │
│         ▼                 ▼                 ▼                 ▼            │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                    MIDDLEWARE LAYER                                  │   │
│  │  CORS • Rate Limiting (KV) • JWT Auth • Input Validation • Audit   │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────┬───────────────────────────────────────────┘
                                  │
          ┌───────────────────────┼───────────────────────┐
          ▼                       ▼                       ▼
┌──────────────────┐   ┌──────────────────┐   ┌──────────────────┐
│  Cloudflare D1   │   │  Cloudflare R2   │   │  Cloudflare KV   │
│  (SQLite DB)     │   │  (Object Store)  │   │  (Cache/RL)      │
│                  │   │                  │   │                  │
│ • Services       │   │ • Employee docs  │   │ • Rate limits    │
│ • Products       │   │ • Hero images    │   │ • Response cache │
│ • Newsletters    │   │ • Publication    │   │ • Session cache  │
│ • Publications   │   │   cover/media    │   │                  │
│ • Jobs/Apps      │   │ • App screenshots│   │                  │
│ • Users/Auth     │   │ • APK files      │   │                  │
│ • Audit Logs     │   │                  │   │                  │
└──────────────────┘   └──────────────────┘   └──────────────────┘
                                  │
                                  ▼
                        ┌──────────────────┐
                        │   External APIs  │
                        │                  │
                        │ • Resend (Email) │
                        │ • Turnstile      │
                        └──────────────────┘
```

### Data Flow

1. **Static Assets** → Cloudflare Pages (global CDN, edge caching)
2. **API Requests** → Cloudflare Worker (runs at edge, <50ms cold start)
3. **Database** → D1 (SQLite, strong consistency, HTTP-based)
4. **Files** → R2 (S3-compatible, private/public access controls)
5. **Cache/Rate Limit** → KV (key-value, eventual consistency, fast reads)

---

## Technology Stack

| Layer | Technology | Version | Purpose |
|-------|------------|---------|---------|
| **Frontend** | HTML5, CSS3, Vanilla JS (ES Modules) | — | Zero-framework, fast, cacheable |
| **API Runtime** | Cloudflare Workers | — | Serverless, edge-deployed |
| **Database** | Cloudflare D1 (SQLite) | — | Relational data, ACID transactions |
| **File Storage** | Cloudflare R2 | — | S3-compatible, private document storage |
| **Cache/Rate Limit** | Cloudflare KV | — | Distributed key-value, TTL support |
| **Authentication** | HS256 JWT + HttpOnly Cookies | — | Stateless, secure sessions |
| **Password Hashing** | PBKDF2-SHA256 (100k iter) + Pepper | — | Per-password salt + app-level secret |
| **Bot Protection** | Cloudflare Turnstile | — | Invisible CAPTCHA, privacy-friendly |
| **Email** | Resend | — | Transactional emails (apps, subscriptions) |
| **CI/CD** | GitHub Actions + Wrangler | — | Automated deploy on push |
| **Testing** | Node.js native `node:test` | — | Zero-dependency, fast unit/integration tests |
| **Local Dev** | Wrangler CLI, Python HTTP server | — | Local Worker + static file serving |

---

## Key Features

### 🌐 Public Website

| Feature | Description |
|---------|-------------|
| **Dynamic Hero** | Per-page hero images & content managed via API |
| **Services Catalogue** | 6 service categories with rich metadata (features, stats, icons) |
| **Products Showcase** | Published products with descriptions, features, CTAs |
| **Android App Store** | Published apps with screenshots, versioning, secure APK downloads |
| **Newsletter Archive** | Paginated, tagged issues with full HTML content |
| **Research/Press/Events** | Three publication types, draft/published workflow |
| **Careers Portal** | Job listings with department/type filtering, applications with resume upload |
| **Bot Performance** | Layout-ready dashboard (metrics placeholder until owner provides data) |
| **Leadership Portal** | Owner-approval-gated About content, role-protected leadership profile |
| **Forms** | Newsletter subscription & job application with Turnstile protection |
| **Security** | Input validation, rate limiting, audit logging, email notifications |

### 👥 Employee Portal

| Feature | Description |
|---------|-------------|
| **Secure Login** | Employee ID + password, JWT in HttpOnly cookie |
| **Session Management** | 8-hour expiry, secure logout, automatic refresh |
| **Team Directory** | Searchable employee list with roles/departments |
| **Real-time Chat** | Direct messages & broadcast (NULL recipient) |
| **Document Management** | Upload, list, download, delete — private R2 storage |
| **Leadership Access** | Explicit super-admin granted flag, server-side enforcement |

### 🔐 Administration

| Feature | Description |
|---------|-------------|
| **Role-Based Access** | `admin` | `super_admin` (RBAC in JWT claims) |
| **Content CRUD** | Services, Products, Apps, Newsletters, Publications, Jobs |
| **Application Management** | View, filter, update status (new→reviewing→shortlisted→rejected) |
| **Subscriber Management** | List, export, unsubscribe handling |
| **Employee Management** | Create, update, deactivate, grant leadership access (super-admin only) |
| **Site Settings** | Key-value configuration (hero images, contact info, etc.) |
| **Audit Logs** | Immutable trail of all sensitive actions (actor, action, resource, IP, UA) |
| **Draft/Publish Workflow** | All content defaults to draft; explicit publish required |

---

## Repository Structure

```
Enalisis-main/
├── .github/
│   └── workflows/
│       ├── ci-backend.yml        # Worker CI/CD, security and deployment
│       ├── ci-frontend.yml       # Pages CI/CD and production smoke tests
│       └── ci-pr.yml             # Pull request checks
├── .gitignore
├── .vscode/
│   └── settings.json             # Editor config (format on save, etc.)
├── README.md                     # This file
├── enalisis/                     # FRONTEND (Cloudflare Pages)
│   ├── index.html                # Home page
│   ├── about.html                # About page
│   ├── bot-performance.html      # Bot performance dashboard
│   ├── services.html             # Services catalogue
│   ├── service-research.html     # Research service detail
│   ├── software-development.html # Software dev service detail
│   ├── products.html             # Products catalogue
│   ├── enalisis-store.html       # Android app store
│   ├── newsletter.html           # Newsletter archive
│   ├── careers.html              # Careers & job listings
│   ├── portal.html               # Employee portal (SPA)
│   ├── leadership.html           # Leadership profile (gated)
│   ├── press.html                # Press listings
│   ├── research.html             # Research listings
│   ├── publication.html          # Publication detail
│   ├── company-policy.html       # Policy page
│   ├── privacy.html              # Privacy policy
│   ├── security-disclosure.html  # Security disclosure
│   ├── css/
│   │   ├── style.css             # Global styles, CSS variables
│   │   ├── nav.css               # Navigation component
│   │   ├── footer.css            # Footer component
│   │   ├── home.css              # Home page styles
│   │   ├── services.css          # Services page styles
│   │   ├── products.css          # Products page styles
│   │   ├── app-store.css         # App store styles
│   │   ├── careers.css           # Careers page styles
│   │   ├── newsletter.css        # Newsletter styles
│   │   ├── portal.css            # Portal styles
│   │   ├── performance.css       # Bot performance styles
│   │   ├── content.css           # Content pages (research/press/event)
│   │   ├── leadership.css        # Leadership page styles
│   │   └── footer.css            # Footer styles
│   ├── js/
│   │   ├── api.js                # API client (auto-detects local/prod)
│   │   ├── shared.js             # Navigation, footer injection, utilities
│   │   ├── partials.js           # HTML partial templates (nav, footer)
│   │   ├── portal.js             # Employee portal SPA logic
│   │   ├── products.js           # Products page logic
│   │   ├── services.js           # Services page logic
│   │   ├── newsletter.js         # Newsletter page logic
│   │   ├── careers.js            # Careers page logic
│   │   ├── publications.js       # Publications page logic
│   │   ├── app-store.js          # App store page logic
│   │   ├── software-development.js # Software dev page logic
│   │   ├── leadership.js         # Leadership page logic
│   │   └── performance.js        # Bot performance logic
│   ├── favicon.svg
│   └── backend/                  # BACKEND (Cloudflare Worker)
│       ├── package.json
│       ├── wrangler.toml         # Worker config (bindings, routes, vars)
│       ├── .dev.vars             # Local dev secrets (gitignored)
│       ├── schema/
│       │   ├── 001_schema.sql    # Core schema (14 tables + indexes)
│       │   ├── 002_seed.sql      # Seed data (settings, services, etc.)
│       │   ├── 003_applications_resume_url.sql
│       │   ├── 004_company_publications.sql
│       │   └── 005_app_store.sql
│       ├── scripts/
│       │   └── setup.js          # Password hash generator (uses ARGON2_PEPPER)
│       └── workers/
│           ├── index.js          # Worker entry point, router
│           ├── lib/
│           │   ├── response.js   # JSON/CORS/error helpers, security headers
│           │   ├── crypto.js     # JWT sign/verify, PBKDF2 verify
│           │   ├── validate.js   # Zod-like input validation schemas
│           │   ├── audit.js      # Audit log writer
│           │   └── email.js      # Resend email sender
│           ├── middleware/
│           │   ├── auth.js       # JWT verification, cookie helpers
│           │   ├── auth.test.js  # Auth middleware tests
│           │   ├── rateLimit.js  # KV-based rate limiting
│           │   └── cache.js      # KV response caching
│           └── handlers/
│               ├── public.js     # Public GET routes
│               ├── forms.js      # POST /subscribe, /apply
│               ├── employee.js   # Employee portal routes
│               ├── admin.js      # Admin CRUD routes
│               └── company-content.test.js # Handler tests
```

---

## API Reference

> **Base URL**: `https://enalisis-api.enalisis.workers.dev/api` (production)
> **Local**: `http://localhost:8787/api`

All routes prefixed with `/api`. Requests require `Content-Type: application/json` unless `multipart/form-data`. Authenticated routes require `credentials: 'include'` for HttpOnly cookie.

### Public Routes

| Method | Endpoint | Description | Query Params |
|--------|----------|-------------|--------------|
| `GET` | `/test` | Health check & environment info | — |
| `GET` | `/settings` | Get all site settings | `?key=<name>` for single |
| `GET` | `/hero` | Get hero image for page | `?page=<home|services|...>` |
| `GET` | `/services` | List published services | `?category=software-development` |
| `GET` | `/services/:slug` | Get single service | — |
| `GET` | `/products` | List published products | — |
| `GET` | `/products/:slug` | Get single product | — |
| `GET` | `/apps` | List published Android apps | — |
| `GET` | `/apps/:slug` | Get app details + screenshots | — |
| `GET` | `/newsletters` | Paginated newsletter list | `?tag=<tag>&page=<n>` |
| `GET` | `/newsletters/:issue` | Get newsletter issue | — |
| `GET` | `/publications` | List published publications | `?type=research|press|event` |
| `GET` | `/publications/:slug` | Get publication detail | `?type=research|press|event` |
| `GET` | `/jobs` | Filtered job listings | `?type=full|intern|contract&department=security|engineering|...` |
| `GET` | `/jobs/:id` | Get job detail | — |
| `POST` | `/subscribe` | Newsletter subscription | Body: `{ email, cf_turnstile_response }` |
| `POST` | `/apply` | Job application | Body: `{ job_id, full_name, email, phone, linkedin_url, resume_file, cover_note }` |

### Employee Portal Routes (Requires Employee JWT)

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/employee/login` | Authenticate employee (sets HttpOnly cookie) |
| `POST` | `/employee/logout` | Clear session cookie |
| `GET` | `/leadership/profile` | Get leadership profile (requires `is_leadership=true` on employee) |
| `GET` | `/employee/team` | List all active employees |
| `GET` | `/employee/chat` | Get conversation with recipient | `?recipient_id=<id>` (NULL = broadcast) |
| `POST` | `/employee/chat` | Send message | Body: `{ recipient_id, message }` |
| `GET` | `/employee/documents` | List user's documents |
| `POST` | `/employee/documents` | Upload document (multipart/form-data) |
| `GET` | `/employee/documents/:id/download` | Download document (signed R2 URL) |
| `DELETE` | `/employee/documents/:id` | Delete document |

### Admin Routes (Requires Admin JWT)

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/admin/login` | Authenticate admin (sets HttpOnly cookie) |
| `POST` | `/admin/logout` | Clear session cookie |
| `*` | `/admin/services[/:id]` | Full CRUD for services |
| `*` | `/admin/products[/:id]` | Full CRUD for products |
| `*` | `/admin/apps[/:id]` | Full CRUD for Android apps (draft by default) |
| `*` | `/admin/newsletters[/:id]` | Full CRUD for newsletters |
| `*` | `/admin/publications[/:id]` | Full CRUD for publications (type: research/press/event) |
| `*` | `/admin/jobs[/:id]` | Full CRUD for jobs |
| `*` | `/admin/applications[/:id]` | View & update application status |
| `GET` | `/admin/subscribers` | List all subscribers |
| `*` | `/admin/employees[/:id]` | Manage employee accounts |
| `PATCH` | `/admin/employees/:id` | Super-admin only: `is_leadership` flag |
| `*` | `/admin/settings` | Manage site settings |
| `GET` | `/admin/audit-logs` | Read audit logs (paginated) |

### Publication Admin Payload

```json
{
  "slug": "unique-slug",
  "content_type": "research|press|event",
  "title": "Publication Title",
  "summary": "Short description",
  "published_at": "2026-12-15",
  "content": "Full HTML content (optional)",
  "cover_url": "https://...",
  "media_url": "https://... (download link for research)",
  "is_published": 0|1  // defaults to 0 (draft)
}
```

---

## Prerequisites

- **Node.js** 22.24.0
- **npm** 10.9.9 (bundled with Node.js 22.24.0)
- **Cloudflare Account** with Workers, Pages, D1, R2, KV access
- **Wrangler CLI** 4.176.0 (installed from the backend lockfile)
- **Resend Account** (for transactional emails)
- **Cloudflare Turnstile** (for bot protection on forms)

```bash
# Verify installations
node --version   # v22.24.0
npm --version    # 10.9.9
cd enalisis/backend && npx wrangler --version  # 4.176.0
```

---

## Local Development

### 1. Clone & Install

```bash
git clone https://github.com/aryan-45/Enalisis-main.git
cd Enalisis-main/enalisis/backend
npm install
```

### 2. Configure Local Environment

Copy the complete template to `.dev.vars` in `enalisis/backend/`:

```bash
cp .dev.vars.example .dev.vars
```

Replace the three placeholder secrets with separate random values (for example, run `openssl rand -hex 32` three times). `.dev.vars` is gitignored and is loaded by Wrangler during local development. Do not use local values in production. For this Cloudflare Worker, production secrets must be stored with `wrangler secret put`; they cannot safely be managed by a committed `.env` file. Non-secret production defaults stay in `wrangler.toml` under `[vars]`.

### 3. Start Frontend (Static Server)

```bash
# From repository root
cd /path/to/Enalisis-main
python3 -m http.server 8080
# Or: npx serve enalisis -p 8080
# Or: VS Code Live Server on enalisis/index.html
```

Open: `http://localhost:8080/enalisis/`

### 4. Start Worker API

```bash
cd enalisis/backend
npm run dev
# Worker runs at http://localhost:8787
```

### 5. Initialize Local Database

```bash
cd enalisis/backend

# Apply the historical schema only to a fresh local database, then its
# one-time local upgrades in order. Demo seed is local-only and comes last.
npx wrangler d1 execute enalisis-db --local --file=schema/001_schema.sql
npx wrangler d1 execute enalisis-db --local --file=schema/003_applications_resume_url.sql
npx wrangler d1 execute enalisis-db --local --file=schema/004_company_publications.sql
npx wrangler d1 execute enalisis-db --local --file=schema/005_app_store.sql
npx wrangler d1 execute enalisis-db --local --file=schema/002_seed.sql
npm run db:migrations:apply:local
```

### 6. Generate Password Hashes

```bash
# Load the same local pepper configured for the Worker, then generate hashes.
set -a
. ./.dev.vars
set +a
npm run setup
# Output: SQL statements to run against D1
```

```bash
# Execute generated SQL
set -a
. ./.dev.vars
set +a
npm run setup > setup.sql
npx wrangler d1 execute enalisis-db --local --file=setup.sql
```

> ⚠️ **Security**: The setup script creates demo accounts with placeholder passwords. **Replace all passwords before production use** and enforce password reset on first login.

### 7. Verify Local Setup

```bash
# Health check
curl http://localhost:8787/api/test

# Test public routes
curl http://localhost:8787/api/services
curl http://localhost:8787/api/products
```

### 8. Frontend API Configuration

The frontend auto-detects environment in `enalisis/js/api.js`:

```javascript
const isLocalHost = ['localhost', '127.0.0.1'].includes(window.location.hostname);
const API_BASE = isLocalHost
  ? `http://${window.location.hostname}:8787/api`
  : 'https://enalisis-api.enalisis.workers.dev/api';
```

No changes needed for local development.

---

## Environment Configuration

### Production Variables (`wrangler.toml` → `[vars]`)

| Variable | Description | Example |
|----------|-------------|---------|
| `ENVIRONMENT` | Runtime environment | `production` |
| `ALLOWED_ORIGIN` | CORS origin (exact match) | `https://enalisis-frontend.pages.dev` |
| `FROM_EMAIL` | Verified Resend sender | `noreply@enalisis.com` |
| `TEAM_EMAIL` | Notification recipient | `team@enalisis.com` |
| `JWT_EXPIRY_SECS` | Session lifetime (seconds) | `28800` (8 hours) |
| `CACHE_TTL_SECS` | KV cache TTL | `300` (5 minutes) |

### Worker Secrets

| Secret | Required now? | Purpose |
|--------|----------|---------|
| `JWT_SECRET` | Yes | Signs/verifies JWT tokens (HS256). |
| `ARGON2_PEPPER` | Yes | Pepper for password hashes. **Never rotate after accounts are created** unless hashes are regenerated. |
| `RESEND_API_KEY` | No | Enables outbound email. Without it, the API skips sending mail. |
| `TURNSTILE_SECRET` | No | Only needed when a Turnstile widget is connected to public forms. |
| `CSRF_SECRET` | No | Reserved for future CSRF protection. |

```bash
# Set secrets (run from enalisis/backend)
npx wrangler secret put JWT_SECRET
npx wrangler secret put ARGON2_PEPPER
```

For GitHub Actions, add the required deployment secrets to both GitHub Environments (`staging` and `production`) as described in [.github/ENVIRONMENT_VARIABLES.md](.github/ENVIRONMENT_VARIABLES.md). Do not add `RESEND_API_KEY` while email delivery is disabled.

### Cloudflare Resources (create once)

```bash
cd enalisis/backend

# D1 Database
npx wrangler d1 create enalisis-db
# → Copy database_id to wrangler.toml

# R2 Bucket
npx wrangler r2 bucket create enalisis-assests

# KV Namespace
npx wrangler kv namespace create CACHE
# → Copy id to wrangler.toml
```

---

## Database Management

### Schema Migrations

| File | Description | When to Run |
|------|-------------|-------------|
| `schema/001_schema.sql` | Core tables and indexes | Historical baseline only |
| `schema/002_seed.sql` | Demo seed content | Local-only, after historical upgrades |
| `schema/003`–`005` | Historical one-time upgrades | Fresh local bootstrap only; not safe to replay |
| `migrations/0006_document_r2_key_index.sql` | Additive index for object consistency audits | Wrangler migration ledger |

### Local Commands

```bash
cd enalisis/backend

# Check/apply only new Wrangler migrations on the current local database.
npm run db:migrations:list:local
npm run db:migrations:apply:local
```

### Production Commands

```bash
cd enalisis/backend

# Review and apply only pending, version-controlled Wrangler migrations.
npm run db:migrations:list:remote
npx wrangler d1 backup create enalisis-db
npm run db:migrations:apply:remote
npm run db:migrations:list:remote
```

> ⚠️ **Production Safety**:
> - Review each migration file before running on production
> - Do not run `schema/001_schema.sql`, `schema/002_seed.sql`, or historical files `003`–`005` against production. `002_seed.sql` contains sample content.
> - See [backend operations runbook](enalisis/backend/OPERATIONS.md) before production D1 changes.
> - Take and verify a backup before applying a migration. Never reset production.

### Seed Data Notes

- **Publications**: Default `is_published=0` (draft). Set to `1` to publish.
- **Software Development Services**: Require `category='software-development'` AND `cta_url` configured.
- **Android Apps**: No APK, screenshots, or metadata seeded — add only owner-approved content.
- **Demo Accounts**: Created via setup script with placeholder hashes. **Must be replaced**.

---

## Deployment

### Backend (Cloudflare Worker)

```bash
cd enalisis/backend

# Verify wrangler.toml has the production bindings

npm run deploy
# → Deploys to Cloudflare Workers
```

**Verify Deployment**:
```bash
curl https://enalisis-api.enalisis.workers.dev/api/test
# Should return: {"status":"ok","message":"Enalisis API is running!",...}
```

### Frontend (Cloudflare Pages)

The frontend is served from the custom Cloudflare Pages domain `https://website.enalisis.online` and the Pages URL `https://enalisis-frontend-5iz.pages.dev`. Both URLs call the Worker API at `https://enalisis-api.enalisis.workers.dev/api`; keep both frontend origins in the Worker CORS allowlist. The Worker hostname is separate from the Pages custom domain.

---

## CI/CD Pipeline

### GitHub Actions Workflows

| Workflow | Trigger | Purpose |
|----------|---------|---------|
| `ci-backend.yml` | Push / pull request; staging and production deployment | Tests, dependency and repository secret scans, Worker deploy and health checks |
| `ci-frontend.yml` | Push / pull request; staging and production deployment | Build, repository secret scan, Pages deploy and smoke tests |
| `ci-pr.yml` | Pull requests | Pull request validation |

### Backend Deploy Flow

```yaml
# .github/workflows/ci-backend.yml
1. Run lint, tests, npm audit, OWASP and TruffleHog checks
2. Build and upload the Worker bundle with Wrangler dry-run
3. On a push to main after all checks pass, deploy using wrangler.toml
4. Verify /api/test and production CORS
```

### Frontend Deploy Flow

```yaml
# .github/workflows/ci-frontend.yml
1. Run HTML, CSS and JavaScript checks
2. Build and smoke-test _deploy/
3. Run security and accessibility checks
4. On a push to main after CI passes, deploy _deploy/ to Cloudflare Pages
5. Verify the production homepage and API CORS
```

### Required GitHub Secrets

| Secret | Description |
|--------|-------------|
| `CLOUDFLARE_API_TOKEN` | Account token with Workers Scripts Edit and Cloudflare Pages Edit permissions |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare account ID |

Existing application secrets such as `JWT_SECRET` and `ARGON2_PEPPER` remain stored as Worker secrets in Cloudflare and are not synchronized or printed by the deployment workflow.

---

## Authentication & Security

### JWT Token Structure

```json
// Employee token
{
  "type": "employee",
  "id": 123,
  "employee_id": "ENA-1042",
  "full_name": "Arjun Sharma",
  "exp": 1734567890
}

// Admin token
{
  "type": "admin",
  "id": 1,
  "username": "admin",
  "full_name": "Platform Admin",
  "rbac_role": "super_admin",
  "exp": 1734567890
}
```

### Cookie Configuration

| Environment | SameSite | Secure | HttpOnly | Path |
|-------------|----------|--------|----------|------|
| Development | `Lax` | `false` | `true` | `/` |
| Production | `None` | `true` | `true` | `/` |

### Password Security

- **Algorithm**: PBKDF2-SHA256, 100,000 iterations
- **Salt**: 16-byte cryptographically random per password
- **Pepper**: Application-level secret (`ARGON2_PEPPER`) from environment
- **Storage Format**: `pbkdf2$100000$<salt_hex>$<hash_hex>`

> ⚠️ **Current Implementation**: Uses PBKDF2 fallback (not Argon2id). Review and consider migrating to WASM-backed Argon2id before production release.

### Security Headers (Applied via `withHeaders`)

```javascript
// response.js
headers.set('X-Content-Type-Options', 'nosniff');
headers.set('X-Frame-Options', 'DENY');
headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
// CSP applied per-route
```

### Rate Limiting

- **Storage**: Cloudflare KV (`CACHE` namespace)
- **Algorithm**: Fixed window with sliding expiry
- **Limits**: Configurable per route (default: 100 req/min/IP)
- **Key**: `ratelimit:${ip}:${route}`

### Audit Logging

Every sensitive action writes to `audit_logs` table:

```sql
INSERT INTO audit_logs (actor_type, actor_id, actor_name, action, resource, resource_id, detail, ip, user_agent)
VALUES ('admin', 1, 'Platform Admin', 'update', 'services', 5, '{"field":"title"}', '1.2.3.4', 'Mozilla/...');
```

### CORS Policy

- **Origin**: Exact match to `ALLOWED_ORIGIN` (no wildcards)
- **Credentials**: `true` (allows HttpOnly cookies)
- **Methods**: `GET, POST, PUT, PATCH, DELETE, OPTIONS`
- **Headers**: `Content-Type, Authorization`

---

## Testing

### Run Test Suite

```bash
cd enalisis/backend
npm test
# Uses Node.js native test runner (node:test)
```

### Test Coverage

| Test File | Coverage |
|-----------|----------|
| `handlers/company-content.test.js` | Public & admin handlers for services, apps, publications, leadership |
| `middleware/auth.test.js` | Cookie attributes (SameSite, Secure, HttpOnly) in dev vs prod |

### Pre-Release Manual Testing Checklist

1. ✅ Start Worker locally (`npm run dev`)
2. ✅ Initialize local D1 using the historical local-only setup documented above
3. ✅ Verify `/api/test` returns 200
4. ✅ Test all public GET routes & pagination
5. ✅ Test newsletter subscribe (valid, duplicate, invalid email)
6. ✅ Test job application (with/without resume, Turnstile)
7. ✅ Verify Turnstile bypass in development
8. ✅ Test employee login → cookie set → authenticated requests
9. ✅ Test employee chat (direct + broadcast)
10. ✅ Test document upload/download/delete (R2)
11. ✅ Test admin login → CRUD all entities
12. ✅ Verify role enforcement (admin vs super-admin)
13. ✅ Test settings management
14. ✅ Verify audit log entries created
15. ✅ Test CORS + cookies from deployed Pages origin
16. ✅ Review Cloudflare Worker logs, D1/KV/R2 metrics

---

## Production Checklist

### Security

- [ ] Replace all demo accounts & passwords (run setup script with production pepper)
- [ ] Rotate `JWT_SECRET`, `ARGON2_PEPPER`, `RESEND_API_KEY`, `TURNSTILE_SECRET`, `CSRF_SECRET`
- [ ] Configure exact `ALLOWED_ORIGIN` (no wildcards)
- [ ] Enable & test Cloudflare Turnstile on all public forms
- [ ] Verify Resend sender domain (DKIM/SPF/DMARC)
- [ ] Apply all database migrations (review each file first)
- [ ] Seed only intended production data (no demo content)
- [ ] Use private R2 storage; restrict bucket access via bucket policies
- [ ] Review CSP, CORS, cookie, cache headers
- [ ] Add automated security scanning (SAST/DAST in CI)

### Operations

- [ ] Add CI/CD pipeline (GitHub Actions configured ✅)
- [ ] Configure Cloudflare Analytics & Worker/D1/R2 alerts
- [ ] Set up D1 automated backups (daily + point-in-time)
- [ ] Add custom 404, health, and operational monitoring endpoints
- [ ] Configure log streaming to external SIEM (Datadog, Splunk, etc.)
- [ ] Document runbooks for common incidents
- [ ] Set up staging environment for pre-production testing

### Performance

- [ ] Enable Cloudflare Auto Minify (HTML/CSS/JS)
- [ ] Enable Brotli compression
- [ ] Configure KV cache TTLs appropriately
- [ ] Add database indexes for query patterns (see schema indexes)
- [ ] Monitor Worker CPU time & D1 row reads

---

## Troubleshooting

### CORS / Cookie Issues

| Symptom | Cause | Fix |
|---------|-------|-----|
| `CORS policy: No 'Access-Control-Allow-Origin'` | `ALLOWED_ORIGIN` mismatch | Ensure exact match including `https://` |
| Cookies not sent cross-site | `SameSite=None` requires `Secure` | Both frontend & API must use HTTPS in production |
| `credentials: 'include'` missing | Frontend fetch config | Add `credentials: 'include'` to all API calls |
| Preflight fails | OPTIONS not handled | Worker returns CORS on OPTIONS (see `corsResponse`) |

### Database / Binding Errors

| Symptom | Cause | Fix |
|---------|-------|-----|
| `D1_ERROR: no such table` | Schema not applied | Inspect migration status; use the reviewed production runbook, never replay the historical schema or sample seed |
| `Binding "DB" not found` | `wrangler.toml` mismatch | Verify `binding = "DB"` matches `env.DB` in code |
| `R2: Access Denied` | Bucket policy / binding | Check `binding = "R2"` and bucket permissions |

### Password Verification Failures

| Symptom | Cause | Fix |
|---------|-------|-----|
| `Invalid credentials` (correct password) | Pepper mismatch | Use **same** `ARGON2_PEPPER` for setup script & Worker |
| All logins fail after deploy | Pepper changed | **Never rotate pepper** after accounts exist. Re-hash all passwords if rotated. |

### Email Delivery Issues

| Symptom | Cause | Fix |
|---------|-------|-----|
| Emails not sent | `RESEND_API_KEY` invalid | Verify key in Resend dashboard |
| Emails to spam | Sender domain not verified | Complete DKIM/SPF/DMARC in Resend |
| `FROM_EMAIL` rejected | Unverified domain | Use verified domain in Resend |

### Worker Deployment Failures

```bash
# Check logs
npx wrangler tail --format=pretty

# Common issues:
# - Compatibility date too old → update in wrangler.toml
# - Bundle size > 1MB → check for large deps
# - Missing bindings → verify wrangler.toml
# - Route pattern mismatch → check zone_name + pattern
```

---

## Contributing

### Development Workflow

1. **Fork** the repository
2. **Create branch**: `git checkout -b feature/your-feature-name`
3. **Develop** with local dev setup (see [Local Development](#local-development))
4. **Test**: `cd enalisis/backend && npm test`
5. **Lint/Format**: Configured in `.vscode/settings.json` (format on save)
6. **Commit**: Conventional commits (`feat:`, `fix:`, `docs:`, `refactor:`)
7. **Push & PR**: Open PR against `main`

### Code Standards

- **JavaScript**: ES Modules, async/await, strict mode
- **CSS**: Custom properties, mobile-first, BEM-ish naming
- **SQL**: Lowercase keywords, explicit columns, comments for complex queries
- **Git**: Linear history preferred (rebase over merge)
- **Tests**: Write tests for new handlers/middleware (see existing test patterns)

### Adding New Features

1. **Database**: Add migration in `schema/NNN_description.sql`
2. **Backend**: Add handler in `workers/handlers/`, register in `index.js`
3. **Frontend**: Add API method in `js/api.js`, create page/component
4. **Tests**: Add test in `handlers/*.test.js` or `middleware/*.test.js`
5. **Docs**: Update this README & API reference

---

## License

This project is licensed under the **MIT License** — see [LICENSE](LICENSE) for details.

```
MIT License

Copyright (c) 2024 Enalisis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## Support & Contact

- **Issues**: [GitHub Issues](https://github.com/aryan-45/Enalisis-main/issues)
- **Security**: Email security@enalisis.com (see [security-disclosure.html](enalisis/security-disclosure.html))
- **Documentation**: This README + inline code comments
- **Status**: Cloudflare Dashboard → Workers/Pages/D1/R2/KV metrics

---

**Built with ❤️ using Cloudflare's developer platform**  
*Edge computing, global CDN, serverless database — all in one ecosystem.*
