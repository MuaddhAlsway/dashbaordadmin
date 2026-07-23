import { db } from "@/db";
import { logAuditEvent } from "./audit";

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 30 * 60 * 1000;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;

export interface LockoutStatus {
  isLocked: boolean;
  failedAttempts: number;
  lockoutExpiresAt: Date | null;
  remainingSeconds: number;
}

export async function recordFailedLogin(
  userId: string,
  ipAddress: string,
  userAgent: string
): Promise<LockoutStatus> {
  const user = await db.queryOne("SELECT id, isActive FROM users WHERE id = ?", [userId]);
  if (!user) {
    return { isLocked: false, failedAttempts: 0, lockoutExpiresAt: null, remainingSeconds: 0 };
  }

  const since = new Date(Date.now() - ATTEMPT_WINDOW_MS);
  const recentAttempts = await db.auditLog.findMany({
    where: {
      userId,
      action: "FAILED_LOGIN",
      createdAt: { gte: since },
    },
    orderBy: { createdAt: "desc" },
  });

  const failedCount = recentAttempts.length + 1;

  await logAuditEvent({
    userId,
    action: "FAILED_LOGIN",
    resource: "auth",
    details: { attemptNumber: failedCount },
    ipAddress,
    userAgent,
  });

  if (failedCount >= MAX_FAILED_ATTEMPTS && user.isActive) {
    const lockoutExpires = new Date(Date.now() + LOCKOUT_DURATION_MS);

    await db.query(
      "UPDATE users SET isActive = 0 WHERE id = ?",
      [userId]
    );

    await logAuditEvent({
      userId,
      action: "ACCOUNT_LOCKED",
      resource: "user",
      resourceId: userId,
      details: {
        reason: "too_many_failed_attempts",
        failedAttempts: failedCount,
        lockoutDuration: LOCKOUT_DURATION_MS,
        expiresAt: lockoutExpires.toISOString(),
      },
      ipAddress,
      userAgent,
    });

    return {
      isLocked: true,
      failedAttempts: failedCount,
      lockoutExpiresAt: lockoutExpires,
      remainingSeconds: Math.ceil(LOCKOUT_DURATION_MS / 1000),
    };
  }

  return {
    isLocked: false,
    failedAttempts: failedCount,
    lockoutExpiresAt: null,
    remainingSeconds: 0,
  };
}

export async function recordSuccessfulLogin(
  userId: string,
  ipAddress: string,
  userAgent: string
): Promise<void> {
  await db.query(
    "UPDATE users SET isActive = 1 WHERE id = ?",
    [userId]
  );

  const since = new Date(Date.now() - ATTEMPT_WINDOW_MS);
  const recentLockout = await db.auditLog.findFirst({
    where: {
      userId,
      action: "ACCOUNT_LOCKED",
      createdAt: { gte: since },
    },
    orderBy: { createdAt: "desc" },
  });

  if (recentLockout) {
    await logAuditEvent({
      userId,
      action: "ACCOUNT_UNLOCKED",
      resource: "user",
      resourceId: userId,
      details: { reason: "successful_login_after_lockout" },
      ipAddress,
      userAgent,
    });
  }

  await logAuditEvent({
    userId,
    action: "LOGIN",
    resource: "auth",
    ipAddress,
    userAgent,
  });
}

export async function isAccountLocked(userId: string): Promise<boolean> {
  const user = await db.queryOne("SELECT isActive FROM users WHERE id = ?", [userId]);
  if (!user) return false;

  if (!user.isActive) {
    const since = new Date(Date.now() - ATTEMPT_WINDOW_MS);
    const lockout = await db.auditLog.findFirst({
      where: {
        userId,
        action: "ACCOUNT_LOCKED",
        createdAt: { gte: since },
      },
      orderBy: { createdAt: "desc" },
    });

    if (lockout) {
      const lockExpiry = new Date(lockout.createdAt.getTime() + LOCKOUT_DURATION_MS);
      if (Date.now() > lockExpiry.getTime()) {
        await db.query("UPDATE users SET isActive = 1 WHERE id = ?", [userId]);
        return false;
      }
      return true;
    }
  }

  return false;
}

export async function forceUnlock(userId: string, adminId: string): Promise<void> {
  await db.query("UPDATE users SET isActive = 1 WHERE id = ?", [userId]);
  await logAuditEvent({
    userId: adminId,
    action: "ACCOUNT_UNLOCKED",
    resource: "user",
    resourceId: userId,
    details: { reason: "admin_forced_unlock" },
  });
}
