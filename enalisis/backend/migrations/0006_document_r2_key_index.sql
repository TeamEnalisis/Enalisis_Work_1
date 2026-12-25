-- Safe additive migration. Supports R2 object consistency audits by key.
CREATE INDEX IF NOT EXISTS idx_documents_r2_key ON documents(r2_key);
