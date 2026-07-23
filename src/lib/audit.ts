import { db } from "@/db";
import type { AuditAction } from "@/types";

interface AuditLogParams {
  userId?: string;
  action: AuditAction;
  resource?: string;
  resourceId?: string;
  details?: string;
  ipAddress?: string;
  userAgent?: string;
  status?: string;
}

export async function createAuditLog(params: AuditLogParams) {
  return db.auditLog.create({
    data: {
      userId: params.userId,
      action: params.action,
      resource: params.resource,
      resourceId: params.resourceId,
      details: params.details,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
      status: params.status ?? "SUCCESS",
    },
  });
}

export async function getAuditLogs(params: {
  userId?: string;
  action?: string;
  page?: number;
  limit?: number;
  startDate?: string;
  endDate?: string;
}) {
  const { userId, action, page = 1, limit = 20, startDate, endDate } = params;
  const skip = (page - 1) * limit;

  const where: Record<string, unknown> = {};
  if (userId) where.userId = userId;
  if (action) where.action = action;
  if (startDate || endDate) {
    where.createdAt = {
      ...(startDate && { gte: new Date(startDate) }),
      ...(endDate && { lte: new Date(endDate) }),
    };
  }

  const [logs, total] = await Promise.all([
    db.auditLog.findMany({
      where,
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
    db.auditLog.count({ where }),
  ]);

  return { logs, total, page, limit, totalPages: Math.ceil(total / limit) };
}
