CREATE TABLE IF NOT EXISTS account_verification (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  verified INTEGER NOT NULL DEFAULT 0,
  google_id TEXT UNIQUE,
  token_hash TEXT,
  expires_at INTEGER
);
