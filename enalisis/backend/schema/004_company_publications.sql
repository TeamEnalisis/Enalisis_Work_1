ALTER TABLE employees ADD COLUMN is_leadership INTEGER NOT NULL DEFAULT 0;
ALTER TABLE services ADD COLUMN category TEXT NOT NULL DEFAULT 'general';
ALTER TABLE services ADD COLUMN cta_label TEXT;
ALTER TABLE services ADD COLUMN cta_url TEXT;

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

CREATE INDEX IF NOT EXISTS idx_publications_pub
  ON publications(is_published, content_type, published_at DESC);
