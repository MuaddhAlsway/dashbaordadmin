import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/api-helpers";
import { detectAnomalies, getAnomalyHistory } from "@/lib/security/anomaly-detection";

export async function GET(request: Request) {
  try {
    const user = await requireAuth(request);
    if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

    if (user.role !== "SUPER_ADMIN" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
    }

    const url = new URL(request.url);
    const action = url.searchParams.get("action");

    if (action === "history") {
      const userId = url.searchParams.get("userId") || undefined;
      const limit = parseInt(url.searchParams.get("limit") || "50", 10);
      const history = await getAnomalyHistory(userId, limit);
      return NextResponse.json({ history });
    }

    const result = await detectAnomalies(user.sub);
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Failed to detect anomalies" }, { status: 500 });
  }
}
