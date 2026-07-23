import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/api-helpers";
import { logAuditEvent, verifyAuditIntegrity, getAuditStats } from "@/lib/security/audit";
import { db } from "@/db";

export async function GET(request: Request) {
  try {
    const user = await requireAuth(request);
    if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

    if (user.role !== "SUPER_ADMIN" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
    }

    const url = new URL(request.url);
    const action = url.searchParams.get("action");

    if (action === "verify-integrity") {
      const result = await verifyAuditIntegrity();
      return NextResponse.json(result);
    }

    if (action === "stats") {
      const hours = parseInt(url.searchParams.get("hours") || "24", 10);
      const stats = await getAuditStats(hours);
      return NextResponse.json(stats);
    }

    const page = parseInt(url.searchParams.get("page") || "1", 10);
    const limit = parseInt(url.searchParams.get("limit") || "50", 10);
    const offset = (page - 1) * limit;
    const userId = url.searchParams.get("userId");
    const actionFilter = url.searchParams.get("actionFilter");

    let query = "SELECT * FROM audit_logs";
    let countQuery = "SELECT COUNT(*) as count FROM audit_logs";
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (userId) {
      conditions.push("userId = ?");
      params.push(userId);
    }
    if (actionFilter) {
      conditions.push("action = ?");
      params.push(actionFilter);
    }

    if (conditions.length > 0) {
      const where = " WHERE " + conditions.join(" AND ");
      query += where;
      countQuery += where;
    }

    query += " ORDER BY createdAt DESC LIMIT ? OFFSET ?";
    params.push(limit, offset);

    const [logs, countResult] = await Promise.all([
      db.queryMany(query, params),
      db.queryOne(countQuery, params.slice(0, conditions.length)),
    ]);

    return NextResponse.json({
      logs,
      pagination: {
        page,
        limit,
        total: countResult?.count || 0,
        pages: Math.ceil((countResult?.count || 0) / limit),
      },
    });
  } catch {
    return NextResponse.json({ error: "Failed to fetch audit logs" }, { status: 500 });
  }
}
