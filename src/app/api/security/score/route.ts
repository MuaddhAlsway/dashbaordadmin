import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/api-helpers";
import { calculateSecurityScore } from "@/lib/security/security-score";

export async function GET(request: Request) {
  try {
    const user = await requireAuth(request);
    if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

    const score = await calculateSecurityScore(user.sub);
    return NextResponse.json(score);
  } catch {
    return NextResponse.json({ error: "Failed to calculate security score" }, { status: 500 });
  }
}
