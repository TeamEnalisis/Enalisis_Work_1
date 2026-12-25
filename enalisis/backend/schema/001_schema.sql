-- ================================================================
-- Enalisis — Schema
-- ================================================================

--PRAGMA journal_mode = WAL;
--PRAGMA foreign_keys = ON;

-- ── site_settings (TDD §10) ──────────────────────────────────
CREATE TABLE IF NOT EXISTS site_settings (
  key         TEXT PRIMARY KEY,
  value       TEXT NOT NULL,
  updated_at  TEXT DEFAULT (datetime('now'))
);

-- ── services (TDD §11) ───────────────────────────────────────
CREATE TABLE IF NOT EXISTS services (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  slug         TEXT    NOT NULL UNIQUE,
  title        TEXT    NOT NULL,
  subtitle     TEXT,
  description  TEXT,
  image_url    TEXT,
  image_key    TEXT,                    -- R2 object key
  icon_svg     TEXT,
  features     TEXT    DEFAULT '[]',   -- JSON array of strings
  stats        TEXT    DEFAULT '[]',   -- JSON array of {label,value}
  sort_order   INTEGER DEFAULT 0,
  is_published INTEGER DEFAULT 1,
  created_at   TEXT    DEFAULT (datetime('now')),
  updated_at   TEXT    DEFAULT (datetime('now'))
);

-- ── products (TDD §12) ───────────────────────────────────────
CREATE TABLE IF NOT EXISTS products (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  slug         TEXT    NOT NULL UNIQUE,
  name         TEXT    NOT NULL,
  tagline      TEXT,
  badge        TEXT,
  description  TEXT,
  image_url    TEXT,
  image_key    TEXT,                    -- R2 object key
  header_color TEXT    DEFAULT '#111827',
  features     TEXT    DEFAULT '[]',   -- JSON array
  cta_label    TEXT,
  cta_url      TEXT,
  sort_order   INTEGER DEFAULT 0,
  is_published INTEGER DEFAULT 1,
  created_at   TEXT    DEFAULT (datetime('now')),
  updated_at   TEXT    DEFAULT (datetime('now'))
);

-- ── newsletters (TDD §13) ─────────────────────────────────────
CREATE TABLE IF NOT EXISTS newsletters (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  issue_number INTEGER NOT NULL UNIQUE,
  title        TEXT    NOT NULL,
  excerpt      TEXT,
  content      TEXT,                   -- full HTML body
  tag          TEXT,
  image_url    TEXT,
  image_key    TEXT,                   -- R2 object key
  published_at TEXT,
  is_published INTEGER DEFAULT 1,
  created_at   TEXT    DEFAULT (datetime('now')),
  updated_at   TEXT    DEFAULT (datetime('now'))
);

-- ── public publications ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS publications (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  slug          TEXT    NOT NULL UNIQUE,
  content_type  TEXT    NOT NULL CHECK (content_type IN ('research', 'press', 'event')),
  title         TEXT    NOT NULL,
  summary       TEXT    NOT NULL,
  content       TEXT,
  published_at  TEXT    NOT NULL,
  cover_url     TEXT,
  media_url     TEXT,
  is_published  INTEGER DEFAULT 0,
  created_at    TEXT    DEFAULT (datetime('now')),
  updated_at    TEXT    DEFAULT (datetime('now'))
);

-- ── subscribers (TDD §13) ────────────────────────────────────
CREATE TABLE IF NOT EXISTS subscribers (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  email            TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  status           TEXT    DEFAULT 'active',   -- active | unsubscribed
  subscribed_at    TEXT    DEFAULT (datetime('now')),
  unsubscribed_at  TEXT
);

-- ── jobs (TDD §14) ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS jobs (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  title          TEXT    NOT NULL,
  department     TEXT    NOT NULL,   -- security|engineering|operations|hr
  type           TEXT    NOT NULL,   -- full|intern|contract
  location       TEXT,
  experience     TEXT,
  description    TEXT,
  requirements   TEXT    DEFAULT '[]',  -- JSON array
  nice_to_have   TEXT    DEFAULT '[]',  -- JSON array
  image_url      TEXT,
  image_key      TEXT,                  -- R2 object key
  is_active      INTEGER DEFAULT 1,
  created_at     TEXT    DEFAULT (datetime('now')),
  updated_at     TEXT    DEFAULT (datetime('now'))
);

-- ── applications (TDD §14, §15) ──────────────────────────────
CREATE TABLE IF NOT EXISTS applications (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id         INTEGER REFERENCES jobs(id) ON DELETE SET NULL,
  job_title      TEXT    NOT NULL,
  full_name      TEXT    NOT NULL,
  email          TEXT    NOT NULL COLLATE NOCASE,
  phone          TEXT,
  linkedin_url   TEXT,
  resume_key     TEXT,                  -- R2 private key (TDD §15)
  resume_filename TEXT,
  role_type      TEXT    DEFAULT 'Full-Time',
  cover_note     TEXT,
  status         TEXT    DEFAULT 'new', -- new|reviewing|shortlisted|rejected
  submitted_at   TEXT    DEFAULT (datetime('now')),
  updated_at     TEXT    DEFAULT (datetime('now'))
);

-- ── employees (TDD §16, §18) ─────────────────────────────────
CREATE TABLE IF NOT EXISTS employees (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  employee_id     TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  password_hash   TEXT    NOT NULL,     -- Argon2id hash (TDD §18)
  full_name       TEXT    NOT NULL,
  initials        TEXT    NOT NULL,
  department      TEXT,
  role_title      TEXT,
  is_active       INTEGER DEFAULT 1,
  created_at      TEXT    DEFAULT (datetime('now')),
  updated_at      TEXT    DEFAULT (datetime('now'))
);

-- ── admins (TDD §17, §18) ────────────────────────────────────
CREATE TABLE IF NOT EXISTS admins (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  username      TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT    NOT NULL,        -- Argon2id hash
  full_name     TEXT    NOT NULL,
  rbac_role     TEXT    DEFAULT 'admin', -- admin|super_admin (TDD §19)
  is_active     INTEGER DEFAULT 1,
  created_at    TEXT    DEFAULT (datetime('now')),
  updated_at    TEXT    DEFAULT (datetime('now'))
);

-- ── documents (TDD §16) ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS documents (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  uploader_id   INTEGER NOT NULL REFERENCES employees(id),
  name          TEXT    NOT NULL,
  r2_key        TEXT    NOT NULL,        -- private R2 path
  file_type     TEXT,
  file_size     INTEGER,
  uploaded_at   TEXT    DEFAULT (datetime('now'))
);

-- ── chats (TDD §16) ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS chats (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  sender_id     INTEGER NOT NULL REFERENCES employees(id),
  recipient_id  INTEGER REFERENCES employees(id),  -- NULL = broadcast
  message       TEXT    NOT NULL,
  sent_at       TEXT    DEFAULT (datetime('now'))
);

-- ── audit_logs (TDD §32) ─────────────────────────────────────
CREATE TABLE IF NOT EXISTS audit_logs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_type  TEXT    NOT NULL,  -- employee|admin|system
  actor_id    INTEGER,
  actor_name  TEXT,
  action      TEXT    NOT NULL,  -- login|logout|create|update|delete|download
  resource    TEXT,              -- table name
  resource_id TEXT,
  detail      TEXT,              -- JSON extra context
  ip          TEXT,
  user_agent  TEXT,
  created_at  TEXT    DEFAULT (datetime('now'))
);

-- ── hero_images ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS hero_images (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  page      TEXT    NOT NULL UNIQUE,  -- home|services|products|newsletter|careers|portal
  image_key TEXT,                     -- R2 key (optional; falls back to image_url)
  image_url TEXT,                     -- external URL fallback
  alt_text  TEXT,
  updated_at TEXT   DEFAULT (datetime('now'))
);

-- ── Indexes (TDD §39 performance) ───────────────────────────
CREATE INDEX IF NOT EXISTS idx_services_pub     ON services(is_published, sort_order);
CREATE INDEX IF NOT EXISTS idx_products_pub     ON products(is_published, sort_order);
CREATE INDEX IF NOT EXISTS idx_newsletters_pub  ON newsletters(is_published, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_publications_pub ON publications(is_published, content_type, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_jobs_active      ON jobs(is_active, type, department);
CREATE INDEX IF NOT EXISTS idx_applications_job ON applications(job_id, status);
CREATE INDEX IF NOT EXISTS idx_applications_email ON applications(email);
CREATE INDEX IF NOT EXISTS idx_chats_conv       ON chats(sender_id, recipient_id, sent_at);
CREATE INDEX IF NOT EXISTS idx_chats_recv       ON chats(recipient_id, sent_at);
CREATE INDEX IF NOT EXISTS idx_audit_actor      ON audit_logs(actor_type, actor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_resource   ON audit_logs(resource, resource_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_docs_uploader    ON documents(uploader_id, uploaded_at DESC);
CREATE INDEX IF NOT EXISTS idx_subscribers_email ON subscribers(email);
