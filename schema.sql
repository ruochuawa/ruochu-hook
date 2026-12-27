-- Ruochu Hook 数据库结构（兼容 Cloudflare D1 与 Node.js 内置 SQLite）

CREATE TABLE IF NOT EXISTS auth_failures (
  ip_key TEXT PRIMARY KEY,
  fail_count INTEGER NOT NULL DEFAULT 0,
  first_fail_at INTEGER NOT NULL,
  locked_until INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS channels (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  token_hash TEXT NOT NULL UNIQUE,
  token_prefix TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  rate_limit_rpm INTEGER NOT NULL DEFAULT 60,
  rules_json TEXT NOT NULL DEFAULT '[]',
  created_at INTEGER NOT NULL,
  last_used_at INTEGER,
  push_count INTEGER NOT NULL DEFAULT 0,
  telemetry_count INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS channel_rate_limits (
  channel_id INTEGER NOT NULL,
  window_min INTEGER NOT NULL,
  req_count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (channel_id, window_min)
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  channel_id INTEGER NOT NULL,
  channel_slug TEXT NOT NULL,
  channel_name TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  level TEXT NOT NULL DEFAULT 'info',
  tags_json TEXT NOT NULL DEFAULT '[]',
  duration_ms INTEGER,
  is_read INTEGER NOT NULL DEFAULT 0,
  source TEXT NOT NULL DEFAULT 'push',
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_notifications_created
  ON notifications(created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_channel
  ON notifications(channel_slug, created_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS telemetry_points (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  channel_id INTEGER NOT NULL,
  channel_slug TEXT NOT NULL,
  metric TEXT NOT NULL,
  val REAL NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_telemetry_lookup
  ON telemetry_points(channel_id, metric, id DESC);

CREATE INDEX IF NOT EXISTS idx_telemetry_time
  ON telemetry_points(channel_id, metric, created_at ASC, id ASC);
