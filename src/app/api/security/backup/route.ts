import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/api-helpers";
import { createBackup, verifyBackupIntegrity, verifyRestoreIntegrity } from "@/lib/security/backup";

export async function GET(request: Request) {
  try {
    const user = await requireAuth(request);
    if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

    if (user.role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
    }

    const url = new URL(request.url);
    const action = url.searchParams.get("action");

    if (action === "verify") {
      const result = await verifyBackupIntegrity();
      return NextResponse.json(result);
    }

    if (action === "verify-restore") {
      const result = await verifyRestoreIntegrity();
      return NextResponse.json(result);
    }

    const format = (url.searchParams.get("format") as "sql" | "json") || "sql";
    const result = await createBackup({ format });

    if (format === "sql" && result.sqlDump) {
      return new NextResponse(result.sqlDump, {
        headers: {
          "Content-Type": "application/sql",
          "Content-Disposition": `attachment; filename="backup-${result.timestamp}.sql"`,
        },
      });
    }

    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Backup failed" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireAuth(request);
    if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

    if (user.role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
    }

    const body = await request.json();
    const { format = "sql", tables } = body;
    const result = await createBackup({ format: format as "sql" | "json", tables });

    if (format === "sql" && result.sqlDump) {
      return new NextResponse(result.sqlDump, {
        headers: {
          "Content-Type": "application/sql",
          "Content-Disposition": `attachment; filename="backup-${result.timestamp}.sql"`,
        },
      });
    }

    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Backup failed" }, { status: 500 });
  }
}
