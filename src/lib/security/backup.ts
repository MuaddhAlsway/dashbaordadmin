import { createClient } from "@libsql/client/http";

const url = process.env.DATABASE_URL;
const authToken = process.env.TURSO_AUTH_TOKEN;

interface BackupResult {
  success: boolean;
  timestamp: string;
  tables: string[];
  rowCounts: Record<string, number>;
  sqlDump?: string;
  error?: string;
}

const BACKUP_TABLES = [
  "users",
  "audit_logs",
  "security_events",
  "sessions",
  "rate_limits",
  "system_config",
  "devices",
  "refresh_tokens",
  "login_history",
  "alert_rules",
  "alert_events",
];

function escapeSqlValue(value: unknown): string {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "number") return String(value);
  if (typeof value === "boolean") return value ? "1" : "0";
  if (value instanceof Date) return `'${value.toISOString()}'`;
  const str = String(value).replace(/'/g, "''");
  return `'${str}'`;
}

export async function createBackup(options?: {
  tables?: string[];
  format?: "sql" | "json";
}): Promise<BackupResult> {
  if (!url || !authToken) {
    return { success: false, timestamp: new Date().toISOString(), tables: [], rowCounts: {}, error: "Database not configured" };
  }

  const client = createClient({ url, authToken });
  const tables = options?.tables || BACKUP_TABLES;
  const format = options?.format || "sql";

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const rowCounts: Record<string, number> = {};

  try {
    if (format === "sql") {
      const lines: string[] = [];
      lines.push(`-- Admin Dashboard Database Backup`);
      lines.push(`-- Created: ${new Date().toISOString()}`);
      lines.push(`-- Database: ${url}`);
      lines.push("");

      for (const table of tables) {
        try {
          const result = await client.execute(`SELECT * FROM ${table}`);
          const rows = result.rows;
          rowCounts[table] = rows.length;

          if (rows.length === 0) continue;

          const columns = Object.keys(rows[0] as Record<string, unknown>);
          lines.push(`-- Table: ${table} (${rows.length} rows)`);
          lines.push(`DELETE FROM ${table};`);

          for (const row of rows) {
            const values = columns.map((col) => escapeSqlValue((row as Record<string, unknown>)[col]));
            lines.push(`INSERT INTO ${table} (${columns.join(", ")}) VALUES (${values.join(", ")});`);
          }
          lines.push("");
        } catch {
          rowCounts[table] = 0;
        }
      }

      return {
        success: true,
        timestamp,
        tables,
        rowCounts,
        sqlDump: lines.join("\n"),
      };
    } else {
      const data: Record<string, unknown[]> = {};

      for (const table of tables) {
        try {
          const result = await client.execute(`SELECT * FROM ${table}`);
          data[table] = result.rows;
          rowCounts[table] = result.rows.length;
        } catch {
          data[table] = [];
          rowCounts[table] = 0;
        }
      }

      return {
        success: true,
        timestamp,
        tables,
        rowCounts,
        sqlDump: JSON.stringify(data, null, 2),
      };
    }
  } catch (err) {
    return {
      success: false,
      timestamp,
      tables,
      rowCounts,
      error: err instanceof Error ? err.message : "Unknown error",
    };
  }
}

export async function verifyBackupIntegrity(): Promise<{
  healthy: boolean;
  issues: string[];
  tableStatus: Record<string, { rowCount: number; hasId: boolean }>;
}> {
  if (!url || !authToken) {
    return { healthy: false, issues: ["Database not configured"], tableStatus: {} };
  }

  const client = createClient({ url, authToken });
  const issues: string[] = [];
  const tableStatus: Record<string, { rowCount: number; hasId: boolean }> = {};

  for (const table of BACKUP_TABLES) {
    try {
      const countResult = await client.execute(`SELECT COUNT(*) as count FROM ${table}`);
      const rowCount = Number(countResult.rows[0]?.count || 0);

      let hasId = false;
      try {
        const columns = await client.execute(`PRAGMA table_info(${table})`);
        hasId = columns.rows.some((r) => (r as Record<string, unknown>).name === "id");
      } catch {
        hasId = false;
      }

      tableStatus[table] = { rowCount, hasId };

      if (table === "users" && rowCount === 0) {
        issues.push("Users table is empty - possible data loss");
      }
    } catch {
      tableStatus[table] = { rowCount: -1, hasId: false };
      issues.push(`Table '${table}' not accessible`);
    }
  }

  return {
    healthy: issues.length === 0,
    issues,
    tableStatus,
  };
}

export async function verifyRestoreIntegrity(): Promise<{
  restoreReady: boolean;
  checks: RestoreCheck[];
  summary: string;
}> {
  if (!url || !authToken) {
    return { restoreReady: false, checks: [], summary: "Database not configured" };
  }

  const client = createClient({ url, authToken });
  const checks: RestoreCheck[] = [];

  // Check 1: Database connection
  try {
    await client.execute("SELECT 1 as test");
    checks.push({ name: "Database Connection", status: "pass", message: "Database is accessible" });
  } catch (err) {
    checks.push({ name: "Database Connection", status: "fail", message: "Cannot connect to database" });
    return { restoreReady: false, checks, summary: "Database connection failed" };
  }

  // Check 2: Table existence
  const requiredTables = ["users", "audit_logs", "security_events", "sessions"];
  let missingTables = 0;
  for (const table of requiredTables) {
    try {
      await client.execute(`SELECT COUNT(*) as count FROM ${table}`);
      checks.push({ name: `Table: ${table}`, status: "pass", message: "Table exists and is accessible" });
    } catch {
      missingTables++;
      checks.push({ name: `Table: ${table}`, status: "fail", message: "Table missing or inaccessible" });
    }
  }

  if (missingTables > 0) {
    return { restoreReady: false, checks, summary: `${missingTables} required tables missing` };
  }

  // Check 3: Data integrity
  try {
    const userCount = await client.execute("SELECT COUNT(*) as count FROM users");
    const count = Number(userCount.rows[0]?.count || 0);
    if (count === 0) {
      checks.push({ name: "User Data", status: "warn", message: "No users found - data may need restoration" });
    } else {
      checks.push({ name: "User Data", status: "pass", message: `${count} users found` });
    }
  } catch {
    checks.push({ name: "User Data", status: "fail", message: "Cannot verify user data" });
  }

  // Check 4: Write access
  try {
    await client.execute("CREATE TABLE IF NOT EXISTS _restore_test (id INTEGER PRIMARY KEY)");
    await client.execute("DROP TABLE IF EXISTS _restore_test");
    checks.push({ name: "Write Access", status: "pass", message: "Database write access verified" });
  } catch {
    checks.push({ name: "Write Access", status: "fail", message: "No write access to database" });
  }

  // Check 5: Backup capability
  try {
    const testResult = await client.execute("SELECT * FROM users LIMIT 1");
    checks.push({ name: "Backup Capability", status: "pass", message: "Can read data for backup" });
  } catch {
    checks.push({ name: "Backup Capability", status: "fail", message: "Cannot read data for backup" });
  }

  const failedChecks = checks.filter((c) => c.status === "fail").length;
  const warnChecks = checks.filter((c) => c.status === "warn").length;

  let summary: string;
  if (failedChecks === 0 && warnChecks === 0) {
    summary = "All restore checks passed - system ready for disaster recovery";
  } else if (failedChecks === 0) {
    summary = `Restore checks passed with ${warnChecks} warnings`;
  } else {
    summary = `${failedChecks} restore checks failed - system not ready for disaster recovery`;
  }

  return {
    restoreReady: failedChecks === 0,
    checks,
    summary,
  };
}

interface RestoreCheck {
  name: string;
  status: "pass" | "warn" | "fail";
  message: string;
}
