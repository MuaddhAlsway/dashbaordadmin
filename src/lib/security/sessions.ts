import { db } from "@/db";

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function randomBytes(n: number): Uint8Array {
  const arr = new Uint8Array(n);
  crypto.getRandomValues(arr);
  return arr;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes).map(b => b.toString(16).padStart(2, "0")).join("");
}

function cuid(): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let id = "";
  const arr = randomBytes(24);
  for (let i = 0; i < 24; i++) id += chars[arr[i] % chars.length];
  return id;
}

function generateRefreshToken(): string {
  return toBase64Url(randomBytes(48));
}

function parseDeviceInfo(userAgent: string): { deviceType: string; browser: string; os: string } {
  const ua = userAgent.toLowerCase();
  let deviceType = "desktop";
  if (/mobile|android|iphone|ipad/i.test(ua)) deviceType = /ipad/i.test(ua) ? "tablet" : "mobile";
  else if (/tablet/i.test(ua)) deviceType = "tablet";

  let browser = "Unknown";
  if (/chrome/i.test(ua) && !/edg|opr/i.test(ua)) browser = "Chrome";
  else if (/firefox/i.test(ua)) browser = "Firefox";
  else if (/safari/i.test(ua) && !/chrome/i.test(ua)) browser = "Safari";
  else if (/edg/i.test(ua)) browser = "Edge";
  else if (/opr|opera/i.test(ua)) browser = "Opera";

  let os = "Unknown";
  if (/windows/i.test(ua)) os = "Windows";
  else if (/mac os/i.test(ua)) os = "macOS";
  else if (/linux/i.test(ua)) os = "Linux";
  else if (/android/i.test(ua)) os = "Android";
  else if (/iphone|ipad/i.test(ua)) os = "iOS";

  return { deviceType, browser, os };
}

async function generateFingerprint(ip: string, userAgent: string): Promise<string> {
  const data = new TextEncoder().encode(`${ip}:${userAgent}`);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return toHex(new Uint8Array(hashBuffer)).slice(0, 32);
}

export async function createSession(params: {
  userId: string;
  ipAddress: string;
  userAgent: string;
  country?: string;
  city?: string;
}): Promise<{ accessToken: string; refreshToken: string }> {
  const { userId, ipAddress, userAgent, country, city } = params;
  const { deviceType, browser, os } = parseDeviceInfo(userAgent);
  const fingerprint = await generateFingerprint(ipAddress, userAgent);
  const family = cuid();

  const accessToken = toBase64Url(randomBytes(32));
  const refreshToken = generateRefreshToken();

  const device = await db.queryOne(
    `SELECT id FROM devices WHERE fingerprint = ? AND userId = ?`,
    [fingerprint, userId]
  );

  let deviceId = device?.id as string | undefined;
  if (!deviceId) {
    deviceId = cuid();
    await db.query(
      `INSERT INTO devices (id, userId, fingerprint, deviceName, deviceType, browser, os, ipAddress, country, city)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [deviceId, userId, fingerprint, `${browser} on ${os}`, deviceType, browser, os, ipAddress, country || null, city || null]
    );
  } else {
    await db.query(
      `UPDATE devices SET lastSeenAt = datetime('now'), ipAddress = ?, country = ?, city = ? WHERE id = ?`,
      [ipAddress, country || null, city || null, deviceId]
    );
  }

  const maxAge = 86400;
  await db.query(
    `INSERT INTO refresh_tokens (id, userId, token, family, expiresAt, ipAddress, userAgent, deviceId)
     VALUES (?, ?, ?, ?, datetime('now', '+' || ? || ' seconds'), ?, ?, ?)`,
    [cuid(), userId, refreshToken, family, String(maxAge * 7), ipAddress, userAgent, deviceId]
  );

  return { accessToken, refreshToken };
}

export async function rotateRefreshToken(params: {
  token: string;
  ipAddress: string;
  userAgent: string;
}): Promise<{ accessToken: string; refreshToken: string } | null> {
  const { token, ipAddress, userAgent } = params;

  const stored = await db.queryOne(
    `SELECT * FROM refresh_tokens WHERE token = ? AND revokedAt IS NULL`,
    [token]
  );

  if (!stored) return null;
  if (new Date(stored.expiresAt as string) < new Date()) {
    await db.query(
      `UPDATE refresh_tokens SET revokedAt = datetime('now') WHERE token = ?`,
      [token]
    );
    return null;
  }

  await db.query(
    `UPDATE refresh_tokens SET revokedAt = datetime('now'), replacedByToken = ? WHERE token = ?`,
    ["rotating", token]
  );

  const newRefreshToken = generateRefreshToken();
  const maxAge = 86400;

  await db.query(
    `INSERT INTO refresh_tokens (id, userId, token, family, expiresAt, ipAddress, userAgent, deviceId)
     VALUES (?, ?, ?, ?, datetime('now', '+' || ? || ' seconds'), ?, ?, ?)`,
    [cuid(), stored.userId, newRefreshToken, stored.family, String(maxAge * 7), ipAddress, userAgent, stored.deviceId]
  );

  const accessToken = toBase64Url(randomBytes(32));
  return { accessToken, refreshToken: newRefreshToken };
}

export async function revokeRefreshToken(token: string): Promise<void> {
  await db.query(
    `UPDATE refresh_tokens SET revokedAt = datetime('now') WHERE token = ?`,
    [token]
  );
}

export async function revokeAllUserTokens(userId: string): Promise<void> {
  await db.query(
    `UPDATE refresh_tokens SET revokedAt = datetime('now') WHERE userId = ? AND revokedAt IS NULL`,
    [userId]
  );
}

export async function revokeTokenFamily(family: string): Promise<void> {
  await db.query(
    `UPDATE refresh_tokens SET revokedAt = datetime('now') WHERE family = ?`,
    [family]
  );
}

export async function getUserSessions(userId: string) {
  return db.queryMany(
    `SELECT rt.*, d.deviceName, d.deviceType, d.browser, d.os, d.country as deviceCountry, d.city as deviceCity
     FROM refresh_tokens rt
     LEFT JOIN devices d ON rt.deviceId = d.id
     WHERE rt.userId = ? AND rt.revokedAt IS NULL AND rt.expiresAt > datetime('now')
     ORDER BY rt.createdAt DESC`,
    [userId]
  );
}

export async function cleanupExpiredTokens(): Promise<number> {
  const result = await db.query(
    `DELETE FROM refresh_tokens WHERE expiresAt < datetime('now') OR revokedAt IS NOT NULL`
  );
  return result.rowsAffected;
}
