import { PrismaClient } from "@prisma/client";
import { PrismaLibSql } from "@prisma/adapter-libsql";
import bcrypt from "bcryptjs";
import "dotenv/config";

const url = process.env.DATABASE_URL;
const authToken = process.env.TURSO_AUTH_TOKEN;

if (!url) {
  console.error("DATABASE_URL is required");
  process.exit(1);
}

const config: { url: string; authToken?: string } = { url };
if (authToken) {
  config.authToken = authToken;
}

const adapter = new PrismaLibSql(config);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log("Connecting to Turso...");
  console.log(`Database: ${url}`);

  console.log("Seeding database...");

  const adminPassword = await bcrypt.hash("Admin123!@#", 12);
  const userPassword = await bcrypt.hash("User123!@#", 12);

  const admin = await prisma.user.upsert({
    where: { email: "admin@example.com" },
    update: {},
    create: {
      email: "admin@example.com",
      name: "Super Admin",
      passwordHash: adminPassword,
      role: "SUPER_ADMIN",
      isActive: true,
      twoFactorEnabled: false,
    },
  });
  console.log(`Created admin: ${admin.email}`);

  const users = [
    { email: "sarah@example.com", name: "Sarah Connor", role: "ADMIN", password: userPassword },
    { email: "mike@example.com", name: "Mike Wilson", role: "MANAGER", password: userPassword },
    { email: "jane@example.com", name: "Jane Doe", role: "EDITOR", password: userPassword },
    { email: "bob@example.com", name: "Bob Johnson", role: "SUPPORT", password: userPassword },
  ];

  for (const userData of users) {
    const user = await prisma.user.upsert({
      where: { email: userData.email },
      update: {},
      create: {
        email: userData.email,
        name: userData.name,
        passwordHash: userData.password,
        role: userData.role,
        isActive: true,
      },
    });
    console.log(`Created user: ${user.email} (${user.role})`);
  }

  await prisma.auditLog.createMany({
    data: [
      { userId: admin.id, action: "LOGIN", details: "Initial login after seed", status: "SUCCESS", ipAddress: "127.0.0.1" },
      { action: "FAILED_LOGIN", details: "Brute force attempt blocked", status: "BLOCKED", ipAddress: "45.33.32.156" },
      { userId: admin.id, action: "USER_CREATE", details: "Created all seeded users", status: "SUCCESS", ipAddress: "127.0.0.1" },
    ],
  });
  console.log("Created audit log entries");

  console.log("\nDatabase seeded successfully!");
  console.log("Admin credentials: admin@example.com / Admin123!@#");
}

main()
  .then(async () => {
    await prisma.$disconnect();
    console.log("Disconnected from Turso.");
  })
  .catch(async (e) => {
    console.error("Seed failed:", e);
    await prisma.$disconnect();
    process.exit(1);
  });
