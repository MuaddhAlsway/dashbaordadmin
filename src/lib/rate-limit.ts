import { db } from "@/db";
import { config } from "@/config";

interface RateLimitCheck {
  allowed: boolean;
  remaining: number;
  resetAt: Date;
}

export async function checkRateLimit(
  key: string,
  maxAttempts: number,
  windowMs: number
): Promise<RateLimitCheck> {
  const now = new Date();
  const windowStart = new Date(now.getTime() - windowMs);

  const existing = await db.rateLimit.findFirst({
    where: {
      key,
      expiresAt: { gt: now },
    },
  });

  if (!existing) {
    await db.rateLimit.create({
      data: {
        key,
        count: 1,
        expiresAt: new Date(now.getTime() + windowMs),
      },
    });
    return {
      allowed: true,
      remaining: maxAttempts - 1,
      resetAt: new Date(now.getTime() + windowMs),
    };
  }

  if (existing.count >= maxAttempts) {
    return {
      allowed: false,
      remaining: 0,
      resetAt: existing.expiresAt,
    };
  }

  await db.rateLimit.update({
    where: { id: existing.id },
    data: { count: existing.count + 1 },
  });

  return {
    allowed: true,
    remaining: maxAttempts - existing.count - 1,
    resetAt: existing.expiresAt,
  };
}

export async function cleanupExpiredRateLimits() {
  return db.rateLimit.deleteMany({
    where: { expiresAt: { lt: new Date() } },
  });
}

export function getRateLimitConfig() {
  return config.rateLimit;
}
