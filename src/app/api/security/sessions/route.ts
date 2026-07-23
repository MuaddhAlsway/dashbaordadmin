import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/api-helpers";
import { getUserSessions, revokeRefreshToken, revokeAllUserTokens } from "@/lib/security/sessions";

export async function GET(request: Request) {
  try {
    const user = await requireAuth(request);
    if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

    const url = new URL(request.url);
    const userId = url.searchParams.get("userId") || user.sub;

    if (userId !== user.sub && user.role !== "SUPER_ADMIN" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
    }

    const sessions = await getUserSessions(userId);
    return NextResponse.json({ sessions });
  } catch {
    return NextResponse.json({ error: "Failed to fetch sessions" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await requireAuth(request);
    if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

    const body = await request.json();
    const { token, userId, revokeAll } = body;

    if (revokeAll && userId) {
      if (userId !== user.sub && user.role !== "SUPER_ADMIN" && user.role !== "ADMIN") {
        return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
      }
      await revokeAllUserTokens(userId);
      return NextResponse.json({ message: "All sessions revoked" });
    }

    if (!token) {
      return NextResponse.json({ error: "Token is required" }, { status: 400 });
    }

    await revokeRefreshToken(token);
    return NextResponse.json({ message: "Session revoked" });
  } catch {
    return NextResponse.json({ error: "Failed to revoke session" }, { status: 500 });
  }
}
