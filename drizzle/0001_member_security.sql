ALTER TABLE alm_sessions ADD COLUMN device TEXT NOT NULL DEFAULT '舊版裝置';
--> statement-breakpoint
ALTER TABLE alm_sessions ADD COLUMN created_at INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE alm_sessions ADD COLUMN public_id TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS alm_session_public_id ON alm_sessions(public_id);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS alm_snapshot_history (
 member_id TEXT NOT NULL REFERENCES alm_members(id) ON DELETE CASCADE,
 revision INTEGER NOT NULL,
 encrypted TEXT NOT NULL,
 updated_at INTEGER NOT NULL,
 PRIMARY KEY(member_id, revision)
);
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS alm_history_archive BEFORE UPDATE OF revision ON alm_snapshots
WHEN NEW.revision > OLD.revision
BEGIN
 INSERT OR IGNORE INTO alm_snapshot_history(member_id,revision,encrypted,updated_at)
 VALUES(OLD.member_id,OLD.revision,OLD.encrypted,OLD.updated_at);
 DELETE FROM alm_snapshot_history WHERE member_id=OLD.member_id AND revision NOT IN
 (SELECT revision FROM alm_snapshot_history WHERE member_id=OLD.member_id ORDER BY revision DESC LIMIT 10);
END;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS alm_mfa (
 member_id TEXT PRIMARY KEY REFERENCES alm_members(id) ON DELETE CASCADE,
 sealed TEXT NOT NULL,
 last_step INTEGER NOT NULL DEFAULT -1
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS alm_mfa_pending (
 member_id TEXT PRIMARY KEY REFERENCES alm_members(id) ON DELETE CASCADE,
 sealed TEXT NOT NULL,
 expires_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS alm_email_verified (
 member_id TEXT PRIMARY KEY REFERENCES alm_members(id) ON DELETE CASCADE,
 email_hash TEXT NOT NULL UNIQUE,
 verified_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS alm_email_challenges (
 member_id TEXT NOT NULL REFERENCES alm_members(id) ON DELETE CASCADE,
 kind TEXT NOT NULL CHECK(kind IN ('verify','reset')),
 email_hash TEXT NOT NULL,
 token_hash TEXT NOT NULL,
 password_hash TEXT NOT NULL,
 expires_at INTEGER NOT NULL,
 PRIMARY KEY(member_id,kind)
);
