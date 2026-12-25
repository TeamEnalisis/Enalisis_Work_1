CREATE TABLE IF NOT EXISTS apps (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  slug            TEXT    NOT NULL UNIQUE,
  name            TEXT    NOT NULL,
  icon_url        TEXT,
  description     TEXT    NOT NULL,
  screenshots     TEXT    NOT NULL DEFAULT '[]',
  version         TEXT    NOT NULL,
  file_size       TEXT    NOT NULL,
  release_date    TEXT    NOT NULL,
  compatibility   TEXT    NOT NULL,
  download_url    TEXT    NOT NULL,
  install_guidance TEXT,
  is_published    INTEGER NOT NULL DEFAULT 0,
  created_at      TEXT    DEFAULT (datetime('now')),
  updated_at      TEXT    DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_apps_published
  ON apps(is_published, release_date DESC);
