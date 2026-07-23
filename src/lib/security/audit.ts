import { db } from "@/db";

export type AuditAction =
  | "LOGIN"
  | "LOGOUT"
  | "FAILED_LOGIN"
  | "ACCOUNT_LOCKED"
  | "ACCOUNT_UNLOCKED"
  | "PASSWORD_CHANGED"
  | "PASSWORD_RESET_REQUESTED"
  | "PASSWORD_RESET_COMPLETED"
  | "ROLE_CHANGED"
  | "USER_CREATED"
  | "USER_DELETED"
  | "USER_DEACTIVATED"
  | "USER_REACTIVATED"
  | "TWO_FA_ENABLED"
  | "TWO_FA_DISABLED"
  | "TWO_FA_BACKUP_USED"
  | "API_KEY_CREATED"
  | "API_KEY_REVOKED"
  | "SESSION_REVOKED"
  | "ALL_SESSIONS_REVOKED"
  | "BACKUP_CREATED"
  | "BACKUP_RESTORED"
  | "SECRET_ROTATED"
  | "RULE_CREATED"
  | "RULE_UPDATED"
  | "RULE_DELETED"
  | "ALERT_ACKNOWLEDGED"
  | "DEVICE_DEACTIVATED"
  | "IP_BLOCKED"
  | "IP_UNBLOCKED"
  | "SETTINGS_CHANGED"
  | "EXPORT_DATA"
  | "IMPORT_DATA";

export interface AuditContext {
  userId: string;
  action: AuditAction;
  resource?: string;
  resourceId?: string;
  details?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
}

export interface AuditEntry {
  id: string;
  userId: string;
  action: AuditAction;
  resource: string | null;
  resourceId: string | null;
  details: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  immutableHash: string;
  previousHash: string | null;
  createdAt: Date;
}

async function computeHash(data: string): Promise<string> {
  const encoder = new TextEncoder();
  const dataBuffer = encoder.encode(data);
  const hashBuffer = await crypto.subtle.digest("SHA-256", dataBuffer);
  const hashArray = new Uint8Array(hashBuffer);
  return Array.from(hashArray).map(b => b.toString(16).padStart(2, "0")).join("");
}

export async function logAuditEvent(context: AuditContext): Promise<AuditEntry> {
  const id = `audit-${crypto.getRandomValues(new Uint32Array(1))[0].toString(36)}-${Date.now()}`;
  const timestamp = new Date().toISOString();

  const lastEntry = await db.queryOne(
    "SELECT immutableHash FROM audit_logs ORDER BY createdAt DESC LIMIT 1"
  );
  const previousHash = lastEntry?.immutableHash || "GENESIS";

  const payload = JSON.stringify({
    id,
    userId: context.userId,
    action: context.action,
    resource: context.resource || null,
    resourceId: context.resourceId || null,
    details: context.details || null,
    ipAddress: context.ipAddress || null,
    userAgent: context.userAgent || null,
    timestamp,
    previousHash,
  });

  const immutableHash = await computeHash(payload + previousHash);

  await db.query(
    `INSERT INTO audit_logs (id, userId, action, resource, resourceId, details, ipAddress, userAgent, immutableHash, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      context.userId,
      context.action,
      context.resource || null,
      context.resourceId || null,
      context.details ? JSON.stringify(context.details) : null,
      context.ipAddress || null,
      context.userAgent || null,
      immutableHash,
      timestamp,
    ]
  );

  return {
    id,
    userId: context.userId,
    action: context.action,
    resource: context.resource || null,
    resourceId: context.resourceId || null,
    details: context.details ? JSON.stringify(context.details) : null,
    ipAddress: context.ipAddress || null,
    userAgent: context.userAgent || null,
    immutableHash,
    previousHash,
    createdAt: new Date(timestamp),
  };
}

export async function verifyAuditIntegrity(
  startTime?: Date,
  endTime?: Date
): Promise<{ valid: boolean; totalEntries: number; tamperedEntries: string[] }> {
  let query = "SELECT * FROM audit_logs";
  const params: unknown[] = [];
  const conditions: string[] = [];

  if (startTime) {
    conditions.push("createdAt >= ?");
    params.push(startTime);
  }
  if (endTime) {
    conditions.push("createdAt <= ?");
    params.push(endTime);
  }
  if (conditions.length > 0) {
    query += " WHERE " + conditions.join(" AND ");
  }
  query += " ORDER BY createdAt ASC";

  const entries = await db.queryMany(query, params);
  const tamperedEntries: string[] = [];
  let previousHash = "GENESIS";

  for (const entry of entries) {
    const payload = JSON.stringify({
      id: entry.id,
      userId: entry.userId,
      action: entry.action,
      resource: entry.resource,
      resourceId: entry.resourceId,
      details: entry.details,
      ipAddress: entry.ipAddress,
      userAgent: entry.userAgent,
      timestamp: entry.createdAt,
      previousHash: entry.previousHash,
    });

    const expectedHash = await computeHash(payload + previousHash);

    if (entry.immutableHash !== expectedHash) {
      tamperedEntries.push(entry.id);
    }
    if (entry.previousHash !== previousHash) {
      tamperedEntries.push(`${entry.id}-chain`);
    }

    previousHash = entry.immutableHash;
  }

  return {
    valid: tamperedEntries.length === 0,
    totalEntries: entries.length,
    tamperedEntries,
  };
}

export async function getAuditStats(hours: number = 24): Promise<{
  totalEvents: number;
  byAction: Record<string, number>;
  uniqueUsers: number;
  uniqueIPs: number;
  recentEvents: AuditEntry[];
}> {
  const since = new Date(Date.now() - hours * 60 * 60 * 1000);

  const totalEvents = await db.auditLog.count({
    where: { createdAt: { gte: since } },
  });

  const allEvents = await db.auditLog.findMany({
    where: { createdAt: { gte: since } },
    orderBy: { createdAt: "desc" },
  });

  const byAction: Record<string, number> = {};
  const userSet = new Set<string>();
  const ipSet = new Set<string>();

  for (const event of allEvents) {
    byAction[event.action] = (byAction[event.action] || 0) + 1;
    if (event.userId) userSet.add(event.userId);
    if (event.ipAddress) ipSet.add(event.ipAddress);
  }

  return {
    totalEvents,
    byAction,
    uniqueUsers: userSet.size,
    uniqueIPs: ipSet.size,
    recentEvents: allEvents.slice(0, 20).map(e => ({
      ...e,
      createdAt: new Date(e.createdAt),
    })),
  };
}
