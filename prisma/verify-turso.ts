import "dotenv/config";
import { createClient } from "@libsql/client";

const client = createClient({
  url: process.env.DATABASE_URL!,
  authToken: process.env.TURSO_AUTH_TOKEN,
});

async function verify() {
  const users = await client.execute("SELECT id, email, name, role FROM users");
  console.log("Users in Turso:");
  for (const row of users.rows) {
    console.log("  [" + row.role + "] " + row.name + " (" + row.email + ")");
  }

  const logs = await client.execute("SELECT id, action, details, status FROM audit_logs");
  console.log("\nAudit Logs: " + logs.rows.length + " entries");
  for (const row of logs.rows) {
    console.log("  [" + row.status + "] " + row.action + ": " + row.details);
  }

  const tables = await client.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name");
  console.log("\nTables: " + tables.rows.map(r => r.name).join(", "));

  client.close();
  console.log("\nConnection verified successfully!");
}

verify().catch((e) => { console.error(e); process.exit(1); });
