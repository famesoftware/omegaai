CREATE TABLE IF NOT EXISTS omega_memory_snapshots (
  account_hash TEXT PRIMARY KEY NOT NULL,
  payload TEXT NOT NULL,
  version INTEGER NOT NULL,
  updated_at TEXT NOT NULL
);
