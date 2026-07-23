import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/api-helpers";
import { getSuspiciousLogins, getLoginHistoryStats } from "@/lib/security/suspicious-login";

export async function GET(request: Request) {
  try {
    const user = await requireAuth(request);
    if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

    if (user.role !== "SUPER_ADMIN" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
    }

    const url = new URL(request.url);
    const hours = parseInt(url.searchParams.get("hours") || "24", 10);
    const minRisk = parseInt(url.searchParams.get("minRisk") || "25", 10);
    const limit = parseInt(url.searchParams.get("limit") || "50", 10);

    const [suspicious, stats] = await Promise.all([
      getSuspiciousLogins({ hours, minRiskScore: minRisk, limit }),
      getLoginHistoryStats(hours),
    ]);

    return NextResponse.json({ suspicious, stats });
  } catch {
    return NextResponse.json({ error: "Failed to fetch login history" }, { status: 500 });
  }
}
