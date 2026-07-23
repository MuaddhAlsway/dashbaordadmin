import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/api-helpers";
import { scanContent, getSecretScanPatterns } from "@/lib/security/secret-scanning";

export async function GET(request: Request) {
  try {
    const user = await requireAuth(request);
    if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

    if (user.role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
    }

    const patterns = getSecretScanPatterns();
    return NextResponse.json({ patterns: patterns.map(p => ({ ...p, pattern: p.pattern.source })) });
  } catch {
    return NextResponse.json({ error: "Failed to fetch patterns" }, { status: 500 });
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
    const { content, filename } = body;

    if (!content) {
      return NextResponse.json({ error: "Content required" }, { status: 400 });
    }

    const result = scanContent(content, filename || "unknown");
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Failed to scan content" }, { status: 500 });
  }
}
