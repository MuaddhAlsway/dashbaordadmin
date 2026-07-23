import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/api-helpers";
import { db } from "@/db";

export async function GET(request: Request) {
  try {
    const user = await requireAuth(request);
    if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

    if (user.role !== "SUPER_ADMIN" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
    }

    const totalUsers = await db.user.count();
    const activeSessions = await db.session.count({ where: { isActive: true } });
    const totalAuditLogs = await db.auditLog.count();
    const unresolvedAlerts = await db.securityEvent.count({
      where: { resolved: false },
    });

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const failedLoginsToday = await db.auditLog.count({
      where: {
        action: "FAILED_LOGIN",
        createdAt: { gte: today },
      },
    });

    const loginsToday = await db.auditLog.count({
      where: {
        action: "LOGIN",
        createdAt: { gte: today },
      },
    });

    const recentFailedLogins = await db.auditLog.findMany({
      where: { action: "FAILED_LOGIN" },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        details: true,
        ipAddress: true,
        createdAt: true,
      },
    });

    return NextResponse.json({
      overview: {
        totalUsers,
        activeSessions,
        totalAuditLogs,
        unresolvedAlerts,
        failedLoginsToday,
        loginsToday,
      },
      recentFailedLogins,
    });
  } catch {
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
