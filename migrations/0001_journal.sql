-- Tables for the journal's likes, readers' pins and comments (worker/api.js).
-- Already applied to the where-journal database on Cloudflare.
CREATE TABLE IF NOT EXISTS likes (key TEXT NOT NULL, visitor TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (key, visitor));
CREATE INDEX IF NOT EXISTS likes_key ON likes(key);
CREATE TABLE IF NOT EXISTS pins (visitor TEXT PRIMARY KEY, city TEXT NOT NULL, country TEXT NOT NULL, lat REAL NOT NULL, lon REAL NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS comments (id INTEGER PRIMARY KEY AUTOINCREMENT, entry TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('comment','question')), name TEXT, body TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting','held','published','hidden','spam')), reply TEXT, sender TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')), decided_at TEXT);
CREATE INDEX IF NOT EXISTS comments_entry ON comments(entry, status);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
INSERT OR IGNORE INTO settings (key, value) VALUES ('hold_links','1'), ('blocked_words','');
