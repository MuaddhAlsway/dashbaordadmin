import { db } from "@/db";
import { logAuditEvent } from "./audit";

export interface RefreshTokenRecord {
  id: string;
  token: string;
  family: string;
  userId: string;
  expiresAt: Date;
  createdAt: Date;
}

export async function createRefreshToken(
  userId: string,
  family?: string
): Promise<{ token: string; family: string; expiresAt: Date }> {
  const tokenFamily = family || `family-${crypto.getRandomValues(new Uint32Array(1))[0].toString(36)}-${Date.now()}`;
  const token = generateTokenString();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  await db.query(
    `INSERT INTO refresh_tokens (id, token, family, userId, expiresAt, isUsed, createdAt)
     VALUES (?, ?, ?, ?, ?, 0, ?)`,
    [`rt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, token, tokenFamily, userId, expiresAt.toISOString(), new Date().toISOString()]
  );

  return { token, family: tokenFamily, expiresAt };
}

export async function rotateRefreshToken(
  oldToken: string,
  userId: string,
  ipAddress: string,
  userAgent: string
): Promise<{ newToken: string; family: string; expiresAt: Date } | null> {
  const record = await db.queryOne(
    "SELECT * FROM refresh_tokens WHERE token = ? AND userId = ? AND isUsed = 0",
    [oldToken, userId]
  );

  if (!record) {
    await db.query(
      "UPDATE refresh_tokens SET isUsed = 1 WHERE token = ? AND userId = ?",
      [oldToken, userId]
    );

    const family = await db.queryOne(
      "SELECT family FROM refresh_tokens WHERE token = ?",
      [oldToken]
    );

    if (family) {
      await revokeTokenFamily(family.family);
      await logAuditEvent({
        userId,
        action: "ALL_SESSIONS_REVOKED",
        resource: "auth",
        details: {
          reason: "refresh_token_reuse_detected",
          family: family.family,
        },
        ipAddress,
        userAgent,
      });
    }
    return null;
  }

  const expiresAt = new Date(record.expiresAt);
  if (expiresAt.getTime() < Date.now()) {
    await revokeTokenFamily(record.family);
    return null;
  }

  await db.query(
    "UPDATE refresh_tokens SET isUsed = 1 WHERE token = ?",
    [oldToken]
  );

  const newToken = generateTokenString();
  const newExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  await db.query(
    `INSERT INTO refresh_tokens (id, token, family, userId, expiresAt, isUsed, createdAt)
     VALUES (?, ?, ?, ?, ?, 0, ?)`,
    [`rt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, newToken, record.family, userId, newExpiresAt.toISOString(), new Date().toISOString()]
  );

  return { newToken, family: record.family, expiresAt: newExpiresAt };
}

export async function revokeTokenFamily(family: string): Promise<number> {
  const result = await db.query(
    "UPDATE refresh_tokens SET isUsed = 1 WHERE family = ?",
    [family]
  );
  return 0;
}

export async function revokeAllUserRefreshTokens(userId: string): Promise<number> {
  await db.query(
    "UPDATE refresh_tokens SET isUsed = 1 WHERE userId = ?",
    [userId]
  );
  return 0;
}

export async function cleanupExpiredRefreshTokens(): Promise<number> {
  await db.query(
    "DELETE FROM refresh_tokens WHERE expiresAt < ? OR isUsed = 1",
    [new Date().toISOString()]
  );
  return 0;
}

export async function getUserRefreshTokens(
  userId: string
): Promise<RefreshTokenRecord[]> {
  const tokens = await db.queryMany(
    "SELECT * FROM refresh_tokens WHERE userId = ? AND isUsed = 0 ORDER BY createdAt DESC",
    [userId]
  );

  return tokens.map(t => ({
    id: t.id,
    token: t.token,
    family: t.family,
    userId: t.userId,
    expiresAt: new Date(t.expiresAt),
    createdAt: new Date(t.createdAt),
  }));
}

function generateTokenString(): string {
  const bytes = new Uint8Array(48);
  crypto.getRandomValues(bytes);
  return Array.from(bytes).map(b => b.toString(16).padStart(2, "0")).join("");
}
