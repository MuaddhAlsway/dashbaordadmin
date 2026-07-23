import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/api-helpers";
import { runDependencyScan, getDependencyScanSchedule } from "@/lib/security/dependency-scanning";

export async function GET(request: Request) {
  try {
    const user = await requireAuth(request);
    if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

    if (user.role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
    }

    const url = new URL(request.url);
    const action = url.searchParams.get("action");

    if (action === "schedule") {
      const schedule = getDependencyScanSchedule();
      return NextResponse.json(schedule);
    }

    const result = await runDependencyScan();
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Failed to run dependency scan" }, { status: 500 });
  }
}
