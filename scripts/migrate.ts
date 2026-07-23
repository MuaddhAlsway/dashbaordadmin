import { createClient } from "@libsql/client/http";
import { config } from "dotenv";

config();

const url = process.env.DATABASE_URL;
const authToken = process.env.TURSO_AUTH_TOKEN;

if (!url) {
  console.error("DATABASE_URL is required");
  process.exit(1);
}

const client = createClient({ url, authToken: authToken || undefined });

async function run(sql: string) {
  console.log(`Running: ${sql.substring(0, 80)}...`);
  await client.execute(sql);
  console.log("  OK");
}

async function migrate() {
  console.log("Starting database migration...\n");

  await run(`
    CREATE TABLE IF NOT EXISTS devices (
      id TEXT PRIMARY KEY,
      userId TEXT NOT NULL,
      fingerprint TEXT NOT NULL,
      deviceName TEXT,
      deviceType TEXT DEFAULT 'unknown',
      browser TEXT,
      os TEXT,
      ipAddress TEXT,
      country TEXT,
      city TEXT,
      lastSeenAt TEXT NOT NULL DEFAULT (datetime('now')),
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      isActive INTEGER NOT NULL DEFAULT 1,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_devices_userId ON devices(userId)
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_devices_fingerprint ON devices(fingerprint)
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS refresh_tokens (
      id TEXT PRIMARY KEY,
      userId TEXT NOT NULL,
      token TEXT NOT NULL UNIQUE,
      family TEXT NOT NULL,
      expiresAt TEXT NOT NULL,
      revokedAt TEXT,
      replacedByToken TEXT,
      ipAddress TEXT,
      userAgent TEXT,
      deviceId TEXT,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (deviceId) REFERENCES devices(id) ON DELETE SET NULL
    )
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_refresh_tokens_userId ON refresh_tokens(userId)
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_refresh_tokens_token ON refresh_tokens(token)
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_refresh_tokens_family ON refresh_tokens(family)
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS login_history (
      id TEXT PRIMARY KEY,
      userId TEXT,
      email TEXT NOT NULL,
      ipAddress TEXT NOT NULL,
      country TEXT,
      city TEXT,
      deviceType TEXT,
      browser TEXT,
      os TEXT,
      status TEXT NOT NULL DEFAULT 'FAILED',
      failureReason TEXT,
      riskScore INTEGER DEFAULT 0,
      metadata TEXT,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE SET NULL
    )
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_login_history_userId ON login_history(userId)
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_login_history_email ON login_history(email)
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_login_history_status ON login_history(status)
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_login_history_createdAt ON login_history(createdAt)
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS alert_rules (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'MEDIUM',
      threshold INTEGER NOT NULL DEFAULT 1,
      windowMs INTEGER NOT NULL DEFAULT 3600000,
      enabled INTEGER NOT NULL DEFAULT 1,
      notifyEmail TEXT,
      lastTriggeredAt TEXT,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS alert_events (
      id TEXT PRIMARY KEY,
      ruleId TEXT NOT NULL,
      message TEXT NOT NULL,
      severity TEXT NOT NULL,
      metadata TEXT,
      acknowledged INTEGER NOT NULL DEFAULT 0,
      acknowledgedAt TEXT,
      acknowledgedBy TEXT,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (ruleId) REFERENCES alert_rules(id) ON DELETE CASCADE
    )
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_alert_events_ruleId ON alert_events(ruleId)
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_alert_events_severity ON alert_events(severity)
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_audit_logs_createdAt ON audit_logs(createdAt)
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_security_events_type ON security_events(type)
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_security_events_severity ON security_events(severity)
  `);

  console.log("\nMigration complete!");
}

migrate().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
