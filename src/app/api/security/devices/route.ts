import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/api-helpers";
import { getUserDevices, revokeDevice, revokeAllDevices } from "@/lib/security/device-fingerprint";

export async function GET(request: Request) {
  try {
    const user = await requireAuth(request);
    if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

    const url = new URL(request.url);
    const userId = url.searchParams.get("userId") || user.sub;

    if (userId !== user.sub && user.role !== "SUPER_ADMIN" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
    }

    const devices = await getUserDevices(userId);
    return NextResponse.json({ devices });
  } catch {
    return NextResponse.json({ error: "Failed to fetch devices" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await requireAuth(request);
    if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

    const body = await request.json();
    const { deviceId, userId, revokeAll } = body;

    if (revokeAll) {
      const targetUserId = userId || user.sub;
      if (targetUserId !== user.sub && user.role !== "SUPER_ADMIN" && user.role !== "ADMIN") {
        return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
      }
      await revokeAllDevices(targetUserId);
      return NextResponse.json({ message: "All devices deactivated" });
    }

    if (deviceId) {
      const success = await revokeDevice(deviceId, user.sub);
      if (!success) {
        return NextResponse.json({ error: "Device not found" }, { status: 404 });
      }
      return NextResponse.json({ message: "Device deactivated" });
    }

    return NextResponse.json({ error: "deviceId or revokeAll required" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Failed to update device" }, { status: 500 });
  }
}
