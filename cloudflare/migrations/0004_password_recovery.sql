CREATE TABLE IF NOT EXISTS password_recovery (
 id TEXT PRIMARY KEY,
 email TEXT NOT NULL,
 code_hash TEXT NOT NULL,
 expires_at INTEGER NOT NULL,
 attempts INTEGER NOT NULL DEFAULT 0,
 verified INTEGER NOT NULL DEFAULT 0,
 consumed INTEGER NOT NULL DEFAULT 0,
 reset_hash TEXT UNIQUE
);
CREATE INDEX IF NOT EXISTS password_recovery_expiry ON password_recovery(expires_at);
