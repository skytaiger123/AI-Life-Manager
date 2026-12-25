CREATE TABLE IF NOT EXISTS alm_members (
 id TEXT PRIMARY KEY,
 username TEXT NOT NULL UNIQUE,
 password_hash TEXT NOT NULL,
 salt TEXT NOT NULL,
 recovery_hash TEXT NOT NULL UNIQUE,
 status TEXT NOT NULL CHECK(status IN ('active','disabled')),
 role TEXT NOT NULL CHECK(role IN ('member','local_only')),
 created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS alm_invites (
 code_hash TEXT PRIMARY KEY,
 label TEXT NOT NULL,
 expires_at INTEGER NOT NULL,
 used_by TEXT,
 revoked INTEGER NOT NULL DEFAULT 0,
 created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS alm_sessions (
 token_hash TEXT PRIMARY KEY,
 member_id TEXT NOT NULL REFERENCES alm_members(id) ON DELETE CASCADE,
 expires_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS alm_sessions_member ON alm_sessions(member_id);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS alm_snapshots (
 member_id TEXT PRIMARY KEY REFERENCES alm_members(id) ON DELETE CASCADE,
 revision INTEGER NOT NULL,
 encrypted TEXT NOT NULL,
 updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS alm_audit (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 event TEXT NOT NULL,
 member_id TEXT,
 created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS alm_rate (
 k TEXT PRIMARY KEY,
 window INTEGER NOT NULL,
 count INTEGER NOT NULL,
 expires_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS alm_rate_expiry ON alm_rate(expires_at);
