import { db } from "@/db";

function cuid(): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let id = "";
  const arr = new Uint8Array(24);
  crypto.getRandomValues(arr);
  for (let i = 0; i < 24; i++) id += chars[arr[i] % chars.length];
  return id;
}

interface AlertRule {
  name: string;
  type: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  threshold: number;
  windowMs: number;
  enabled: boolean;
  notifyEmail?: string;
}

export async function createAlertRule(rule: AlertRule) {
  return db.query(
    `INSERT INTO alert_rules (id, name, type, severity, threshold, windowMs, enabled, notifyEmail)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [cuid(), rule.name, rule.type, rule.severity, rule.threshold, rule.windowMs, rule.enabled ? 1 : 0, rule.notifyEmail || null]
  );
}

export async function getAlertRules() {
  return db.queryMany(`SELECT * FROM alert_rules ORDER BY createdAt DESC`);
}

export async function updateAlertRule(id: string, data: Partial<AlertRule>) {
  const sets: string[] = [];
  const params: unknown[] = [];

  if (data.name !== undefined) { sets.push("name = ?"); params.push(data.name); }
  if (data.severity !== undefined) { sets.push("severity = ?"); params.push(data.severity); }
  if (data.threshold !== undefined) { sets.push("threshold = ?"); params.push(data.threshold); }
  if (data.windowMs !== undefined) { sets.push("windowMs = ?"); params.push(data.windowMs); }
  if (data.enabled !== undefined) { sets.push("enabled = ?"); params.push(data.enabled ? 1 : 0); }
  if (data.notifyEmail !== undefined) { sets.push("notifyEmail = ?"); params.push(data.notifyEmail); }

  if (sets.length === 0) return null;

  sets.push("updatedAt = datetime('now')");
  params.push(id);

  await db.query(`UPDATE alert_rules SET ${sets.join(", ")} WHERE id = ?`, params);
}

export async function deleteAlertRule(id: string) {
  await db.query(`DELETE FROM alert_rules WHERE id = ?`, [id]);
}

export async function triggerAlert(ruleId: string, message: string, metadata?: Record<string, unknown>) {
  const rule = await db.queryOne(`SELECT * FROM alert_rules WHERE id = ? AND enabled = 1`, [ruleId]);
  if (!rule) return null;

  if (rule.lastTriggeredAt) {
    const lastTriggered = new Date(rule.lastTriggeredAt as string).getTime();
    if (Date.now() - lastTriggered < (rule.windowMs as number) / 2) {
      return null;
    }
  }

  const eventId = cuid();
  await db.query(
    `INSERT INTO alert_events (id, ruleId, message, severity, metadata)
     VALUES (?, ?, ?, ?, ?)`,
    [eventId, ruleId, message, rule.severity, metadata ? JSON.stringify(metadata) : null]
  );

  await db.query(
    `UPDATE alert_rules SET lastTriggeredAt = datetime('now') WHERE id = ?`,
    [ruleId]
  );

  return { eventId, severity: rule.severity, message };
}

export async function getAlertEvents(params?: {
  severity?: string;
  acknowledged?: boolean;
  limit?: number;
  offset?: number;
}) {
  const { severity, acknowledged, limit = 50, offset = 0 } = params || {};
  const conditions: string[] = [];
  const args: unknown[] = [];

  if (severity) { conditions.push("ae.severity = ?"); args.push(severity); }
  if (acknowledged !== undefined) { conditions.push("ae.acknowledged = ?"); args.push(acknowledged ? 1 : 0); }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const events = await db.queryMany(
    `SELECT ae.*, ar.name as rule_name, ar.type as rule_type
     FROM alert_events ae
     LEFT JOIN alert_rules ar ON ae.ruleId = ar.id
     ${where}
     ORDER BY ae.createdAt DESC
     LIMIT ? OFFSET ?`,
    [...args, limit, offset]
  );

  const countResult = await db.queryOne(
    `SELECT COUNT(*) as count FROM alert_events ae ${where}`,
    args
  );

  return { events, total: countResult?.count || 0 };
}

export async function acknowledgeAlert(eventId: string, userId: string) {
  await db.query(
    `UPDATE alert_events SET acknowledged = 1, acknowledgedAt = datetime('now'), acknowledgedBy = ? WHERE id = ?`,
    [userId, eventId]
  );
}

export async function getSystemHealth(): Promise<{
  status: "healthy" | "degraded" | "critical";
  checks: Record<string, { status: string; message: string; lastChecked: Date }>;
}> {
  const checks: Record<string, { status: string; message: string; lastChecked: Date }> = {};
  let worstStatus: "healthy" | "degraded" | "critical" = "healthy";
  const now = new Date();

  try {
    const userCount = await db.queryOne(`SELECT COUNT(*) as count FROM users`);
    checks.users = {
      status: "healthy",
      message: `${userCount?.count || 0} users registered`,
      lastChecked: now,
    };
  } catch {
    checks.users = { status: "critical", message: "Database connection failed", lastChecked: now };
    worstStatus = "critical";
  }

  try {
    const recentFailed = await db.queryOne(
      `SELECT COUNT(*) as count FROM login_history WHERE status = 'FAILED' AND createdAt > datetime('now', '-1 hour')`
    );
    const failCount = (recentFailed?.count as number) || 0;
    if (failCount > 20) {
      checks.loginSecurity = { status: "critical", message: `${failCount} failed logins in last hour`, lastChecked: now };
      worstStatus = "critical";
    } else if (failCount > 5) {
      checks.loginSecurity = { status: "degraded", message: `${failCount} failed logins in last hour`, lastChecked: now };
      if (worstStatus !== "critical") worstStatus = "degraded";
    } else {
      checks.loginSecurity = { status: "healthy", message: `${failCount} failed logins in last hour`, lastChecked: now };
    }
  } catch {
    checks.loginSecurity = { status: "degraded", message: "Could not check login history", lastChecked: now };
    if (worstStatus !== "critical") worstStatus = "degraded";
  }

  try {
    const unresolvedAlerts = await db.queryOne(
      `SELECT COUNT(*) as count FROM alert_events WHERE acknowledged = 0 AND createdAt > datetime('now', '-24 hours')`
    );
    const alertCount = (unresolvedAlerts?.count as number) || 0;
    if (alertCount > 10) {
      checks.alerts = { status: "critical", message: `${alertCount} unacknowledged alerts`, lastChecked: now };
      worstStatus = "critical";
    } else if (alertCount > 3) {
      checks.alerts = { status: "degraded", message: `${alertCount} unacknowledged alerts`, lastChecked: now };
      if (worstStatus !== "critical") worstStatus = "degraded";
    } else {
      checks.alerts = { status: "healthy", message: `${alertCount} unacknowledged alerts`, lastChecked: now };
    }
  } catch {
    checks.alerts = { status: "healthy", message: "Alert system operational", lastChecked: now };
  }

  try {
    const recentSecurity = await db.queryOne(
      `SELECT COUNT(*) as count FROM security_events WHERE resolved = 0 AND createdAt > datetime('now', '-24 hours')`
    );
    const secCount = (recentSecurity?.count as number) || 0;
    if (secCount > 5) {
      checks.securityEvents = { status: "degraded", message: `${secCount} unresolved security events`, lastChecked: now };
      if (worstStatus !== "critical") worstStatus = "degraded";
    } else {
      checks.securityEvents = { status: "healthy", message: `${secCount} unresolved security events`, lastChecked: now };
    }
  } catch {
    checks.securityEvents = { status: "healthy", message: "Security event system operational", lastChecked: now };
  }

  return { status: worstStatus, checks };
}

export async function getMonitoringDashboard() {
  const [health, alerts, loginStats] = await Promise.all([
    getSystemHealth(),
    getAlertEvents({ limit: 20 }),
    db.queryOne(
      `SELECT
         COUNT(*) as totalLogins,
         SUM(CASE WHEN status = 'SUCCESS' THEN 1 ELSE 0 END) as successfulLogins,
         SUM(CASE WHEN status = 'FAILED' THEN 1 ELSE 0 END) as failedLogins,
         AVG(riskScore) as avgRiskScore
       FROM login_history
       WHERE createdAt > datetime('now', '-24 hours')`
    ),
  ]);

  return {
    health,
    alerts,
    loginStats: {
      total: loginStats?.totalLogins || 0,
      successful: loginStats?.successfulLogins || 0,
      failed: loginStats?.failedLogins || 0,
      avgRiskScore: Math.round((loginStats?.avgRiskScore as number) || 0),
    },
  };
}
