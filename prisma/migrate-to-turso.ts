import "dotenv/config";
import { createClient } from "@libsql/client";
import bcrypt from "bcryptjs";

const url = process.env.DATABASE_URL;
const authToken = process.env.TURSO_AUTH_TOKEN;

if (!url) {
  console.error("DATABASE_URL is required");
  process.exit(1);
}

const client = createClient({
  url,
  authToken: authToken || undefined,
});

const schema = `
CREATE TABLE IF NOT EXISTS "users" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "email" TEXT NOT NULL,
  "name" TEXT,
  "passwordHash" TEXT NOT NULL,
  "role" TEXT NOT NULL DEFAULT 'SUPPORT',
  "avatar" TEXT,
  "isActive" INTEGER NOT NULL DEFAULT 1,
  "twoFactorEnabled" INTEGER NOT NULL DEFAULT 0,
  "twoFactorSecret" TEXT,
  "backupCodes" TEXT,
  "lastPasswordChange" DATETIME,
  "lastLoginAt" DATETIME,
  "failedLoginAttempts" INTEGER NOT NULL DEFAULT 0,
  "lockedUntil" DATETIME,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS "users_email_key" ON "users"("email");

CREATE TABLE IF NOT EXISTS "sessions" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "token" TEXT NOT NULL,
  "ipAddress" TEXT,
  "userAgent" TEXT,
  "deviceInfo" TEXT,
  "isActive" INTEGER NOT NULL DEFAULT 1,
  "expiresAt" DATETIME NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastActiveAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "sessions_token_key" ON "sessions"("token");

CREATE TABLE IF NOT EXISTS "audit_logs" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT,
  "action" TEXT NOT NULL,
  "resource" TEXT,
  "resourceId" TEXT,
  "details" TEXT,
  "ipAddress" TEXT,
  "userAgent" TEXT,
  "status" TEXT NOT NULL DEFAULT 'SUCCESS',
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "audit_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS "audit_logs_userId_idx" ON "audit_logs"("userId");
CREATE INDEX IF NOT EXISTS "audit_logs_action_idx" ON "audit_logs"("action");
CREATE INDEX IF NOT EXISTS "audit_logs_createdAt_idx" ON "audit_logs"("createdAt");

CREATE TABLE IF NOT EXISTS "login_history" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT,
  "email" TEXT NOT NULL,
  "ipAddress" TEXT,
  "userAgent" TEXT,
  "status" TEXT NOT NULL,
  "failureReason" TEXT,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "login_history_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS "login_history_email_idx" ON "login_history"("email");
CREATE INDEX IF NOT EXISTS "login_history_createdAt_idx" ON "login_history"("createdAt");

CREATE TABLE IF NOT EXISTS "security_events" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT,
  "type" TEXT NOT NULL,
  "severity" TEXT NOT NULL DEFAULT 'INFO',
  "description" TEXT,
  "ipAddress" TEXT,
  "userAgent" TEXT,
  "metadata" TEXT,
  "resolved" INTEGER NOT NULL DEFAULT 0,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "security_events_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS "security_events_type_idx" ON "security_events"("type");
CREATE INDEX IF NOT EXISTS "security_events_severity_idx" ON "security_events"("severity");
CREATE INDEX IF NOT EXISTS "security_events_createdAt_idx" ON "security_events"("createdAt");

CREATE TABLE IF NOT EXISTS "rate_limits" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "key" TEXT NOT NULL,
  "count" INTEGER NOT NULL DEFAULT 1,
  "expiresAt" DATETIME NOT NULL
);

CREATE INDEX IF NOT EXISTS "rate_limits_key_idx" ON "rate_limits"("key");

CREATE TABLE IF NOT EXISTS "system_config" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "key" TEXT NOT NULL,
  "value" TEXT NOT NULL,
  "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS "system_config_key_key" ON "system_config"("key");
`;

async function migrate() {
  console.log("Connecting to Turso...");
  console.log(`Database: ${url}`);

  const statements = schema
    .split(";")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  let successCount = 0;
  let errorCount = 0;

  for (const stmt of statements) {
    try {
      await client.execute(stmt + ";");
      successCount++;
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes("already exists")) {
        successCount++;
      } else {
        console.error(`Error executing: ${stmt.substring(0, 60)}...`);
        console.error(`  ${msg}`);
        errorCount++;
      }
    }
  }

  console.log(`\nMigration complete: ${successCount} succeeded, ${errorCount} failed`);
}

async function seed() {
  console.log("\nSeeding database...");

  const adminPassword = await bcrypt.hash("Admin123!@#", 12);
  const userPassword = await bcrypt.hash("User123!@#", 12);

  const adminId = "admin-001";
  const userIds = ["user-002", "user-003", "user-004", "user-005"];

  await client.execute({
    sql: `INSERT OR REPLACE INTO users (id, email, name, passwordHash, role, isActive, twoFactorEnabled, failedLoginAttempts, createdAt, updatedAt)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))`,
    args: [adminId, "admin@example.com", "Super Admin", adminPassword, "SUPER_ADMIN", 1, 0, 0],
  });
  console.log("Created: admin@example.com");

  const users = [
    { id: userIds[0], email: "sarah@example.com", name: "Sarah Connor", role: "ADMIN", password: userPassword },
    { id: userIds[1], email: "mike@example.com", name: "Mike Wilson", role: "MANAGER", password: userPassword },
    { id: userIds[2], email: "jane@example.com", name: "Jane Doe", role: "EDITOR", password: userPassword },
    { id: userIds[3], email: "bob@example.com", name: "Bob Johnson", role: "SUPPORT", password: userPassword },
  ];

  for (const u of users) {
    await client.execute({
      sql: `INSERT OR REPLACE INTO users (id, email, name, passwordHash, role, isActive, twoFactorEnabled, failedLoginAttempts, createdAt, updatedAt)
            VALUES (?, ?, ?, ?, ?, 1, 0, 0, datetime('now'), datetime('now'))`,
      args: [u.id, u.email, u.name, u.password, u.role],
    });
    console.log(`Created: ${u.email} (${u.role})`);
  }

  const auditEntries = [
    { id: `audit-001`, userId: adminId, action: "LOGIN", details: "Initial login after seed", status: "SUCCESS", ip: "127.0.0.1" },
    { id: `audit-002`, userId: null, action: "FAILED_LOGIN", details: "Brute force attempt blocked", status: "BLOCKED", ip: "45.33.32.156" },
    { id: `audit-003`, userId: adminId, action: "USER_CREATE", details: "Created all seeded users", status: "SUCCESS", ip: "127.0.0.1" },
  ];

  for (const a of auditEntries) {
    await client.execute({
      sql: `INSERT OR REPLACE INTO audit_logs (id, userId, action, details, ipAddress, status, createdAt)
            VALUES (?, ?, ?, ?, ?, ?, datetime('now'))`,
      args: [a.id, a.userId, a.action, a.details, a.ip, a.status],
    });
  }
  console.log("Created audit log entries");

  console.log("\nSeeding complete!");
  console.log("Admin credentials: admin@example.com / Admin123!@#");
}

async function main() {
  try {
    await migrate();
    await seed();
  } catch (error) {
    console.error("Migration/seed failed:", error);
    process.exit(1);
  } finally {
    client.close();
    console.log("\nDisconnected from Turso.");
  }
}

main();
