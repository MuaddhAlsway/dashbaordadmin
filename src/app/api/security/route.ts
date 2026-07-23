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
    const activeUsers = await db.user.count({ where: { isActive: true } });
    const activeSessions = await db.session.count({ where: { isActive: true } });

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const failedLoginsToday = await db.auditLog.count({
      where: {
        action: "FAILED_LOGIN",
        createdAt: { gte: today },
      },
    });

    const securityAlerts = await db.securityEvent.count({
      where: { resolved: false },
    });

    const auditEventsToday = await db.auditLog.count({
      where: {
        createdAt: { gte: today },
      },
    });

    const recentSecurityEvents = await db.securityEvent.findMany({
      take: 10,
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      stats: {
        totalUsers,
        activeUsers,
        activeSessions,
        failedLoginsToday,
        securityAlerts,
        auditEventsToday,
        systemStatus: "operational",
      },
      recentSecurityEvents,
    });
  } catch {
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
