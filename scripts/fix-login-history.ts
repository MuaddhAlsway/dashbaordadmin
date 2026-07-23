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
  try {
    await client.execute(sql);
    console.log(`OK: ${sql.substring(0, 60)}`);
  } catch (e: any) {
    console.log(`SKIP (already exists?): ${sql.substring(0, 60)} - ${e.message}`);
  }
}

async function fix() {
  await run(`ALTER TABLE login_history ADD COLUMN country TEXT`);
  await run(`ALTER TABLE login_history ADD COLUMN city TEXT`);
  await run(`ALTER TABLE login_history ADD COLUMN deviceType TEXT`);
  await run(`ALTER TABLE login_history ADD COLUMN browser TEXT`);
  await run(`ALTER TABLE login_history ADD COLUMN os TEXT`);
  await run(`ALTER TABLE login_history ADD COLUMN riskScore INTEGER DEFAULT 0`);
  await run(`ALTER TABLE login_history ADD COLUMN metadata TEXT`);
  console.log("\nDone!");
}

fix().catch((err) => {
  console.error("Failed:", err);
  process.exit(1);
});
