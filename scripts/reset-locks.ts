import { createClient } from "@libsql/client/http";
import { config } from "dotenv";

config();

const client = createClient({
  url: process.env.DATABASE_URL!,
  authToken: process.env.TURSO_AUTH_TOKEN || undefined,
});

async function reset() {
  // Reset admin account lock
  await client.execute({
    sql: `UPDATE users SET failedLoginAttempts = 0, lockedUntil = NULL WHERE email = 'admin@example.com'`,
    args: [],
  });
  console.log("Admin account unlocked");

  // Clear rate limits
  await client.execute({
    sql: `DELETE FROM rate_limits WHERE key LIKE 'login:%'`,
    args: [],
  });
  console.log("Login rate limits cleared");

  // Also clear any other users
  await client.execute({
    sql: `UPDATE users SET failedLoginAttempts = 0, lockedUntil = NULL`,
    args: [],
  });
  console.log("All accounts unlocked");

  // Verify
  const result = await client.execute({
    sql: `SELECT email, failedLoginAttempts, lockedUntil FROM users`,
    args: [],
  });
  console.log("\nUsers:");
  for (const row of result.rows) {
    console.log(`  ${row.email}: attempts=${row.failedLoginAttempts}, locked=${row.lockedUntil}`);
  }
}

reset().catch(console.error);
