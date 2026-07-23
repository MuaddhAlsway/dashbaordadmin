import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/api-helpers";
import { checkIPReputation, getThreatFeed, blockIP, unblockIP, getBlockedIPs } from "@/lib/security/threat-intelligence";

export async function GET(request: Request) {
  try {
    const user = await requireAuth(request);
    if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

    if (user.role !== "SUPER_ADMIN" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
    }

    const url = new URL(request.url);
    const action = url.searchParams.get("action");

    if (action === "check-ip") {
      const ip = url.searchParams.get("ip");
      if (!ip) return NextResponse.json({ error: "IP required" }, { status: 400 });
      const result = await checkIPReputation(ip);
      return NextResponse.json(result);
    }

    if (action === "blocked") {
      const blocked = await getBlockedIPs();
      return NextResponse.json({ blocked });
    }

    const feed = await getThreatFeed();
    return NextResponse.json(feed);
  } catch {
    return NextResponse.json({ error: "Failed to fetch threat intelligence" }, { status: 500 });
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
    const { action, ip, reason } = body;

    if (action === "block") {
      if (!ip) return NextResponse.json({ error: "IP required" }, { status: 400 });
      await blockIP(ip, reason || "Manual block");
      return NextResponse.json({ message: `IP ${ip} blocked` });
    }

    if (action === "unblock") {
      if (!ip) return NextResponse.json({ error: "IP required" }, { status: 400 });
      await unblockIP(ip);
      return NextResponse.json({ message: `IP ${ip} unblocked` });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Failed to process request" }, { status: 500 });
  }
}
