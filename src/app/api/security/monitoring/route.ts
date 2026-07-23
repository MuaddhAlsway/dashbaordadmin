import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/api-helpers";
import { getMonitoringDashboard, getAlertRules, createAlertRule, updateAlertRule, deleteAlertRule, acknowledgeAlert, getAlertEvents } from "@/lib/security/monitoring";

export async function GET(request: Request) {
  try {
    const user = await requireAuth(request);
    if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

    if (user.role !== "SUPER_ADMIN" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
    }

    const url = new URL(request.url);
    const view = url.searchParams.get("view");

    if (view === "alerts") {
      const severity = url.searchParams.get("severity") || undefined;
      const acknowledged = url.searchParams.get("acknowledged") !== null ? url.searchParams.get("acknowledged") === "true" : undefined;
      const limit = parseInt(url.searchParams.get("limit") || "50", 10);
      const offset = parseInt(url.searchParams.get("offset") || "0", 10);
      const alerts = await getAlertEvents({ severity, acknowledged, limit, offset });
      return NextResponse.json(alerts);
    }

    if (view === "rules") {
      const rules = await getAlertRules();
      return NextResponse.json({ rules });
    }

    const dashboard = await getMonitoringDashboard();
    return NextResponse.json(dashboard);
  } catch {
    return NextResponse.json({ error: "Failed to fetch monitoring data" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireAuth(request);
    if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

    if (user.role !== "SUPER_ADMIN" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
    }

    const body = await request.json();
    const { action } = body;

    if (action === "create-rule") {
      const { name, type, severity, threshold, windowMs, enabled, notifyEmail } = body;
      await createAlertRule({ name, type, severity, threshold, windowMs, enabled: enabled !== false, notifyEmail });
      return NextResponse.json({ message: "Alert rule created" });
    }

    if (action === "update-rule") {
      const { id, ...data } = body;
      await updateAlertRule(id, data);
      return NextResponse.json({ message: "Alert rule updated" });
    }

    if (action === "delete-rule") {
      await deleteAlertRule(body.id);
      return NextResponse.json({ error: "Alert rule deleted" });
    }

    if (action === "acknowledge") {
      const { eventId, userId } = body;
      await acknowledgeAlert(eventId, userId);
      return NextResponse.json({ message: "Alert acknowledged" });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Failed to process request" }, { status: 500 });
  }
}
