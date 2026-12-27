-- D1 schema for rubenhiguita-telemetry (isolated from read-only apex site)
-- Apply with: wrangler d1 execute rubenhiguita-telemetry --remote --file=schema.sql

CREATE TABLE IF NOT EXISTS telemetry_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source TEXT NOT NULL CHECK (length(source) BETWEEN 1 AND 64),
  metric TEXT NOT NULL CHECK (length(metric) BETWEEN 1 AND 64),
  value REAL NOT NULL,
  unit TEXT NOT NULL CHECK (length(unit) BETWEEN 1 AND 16),
  ts INTEGER NOT NULL,
  received_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;

CREATE INDEX IF NOT EXISTS idx_telemetry_source_metric_ts
  ON telemetry_events (source, metric, ts DESC);
