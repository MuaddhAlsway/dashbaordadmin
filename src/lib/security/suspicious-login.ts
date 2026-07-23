import { db } from "@/db";

function cuid(): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let id = "";
  const arr = new Uint8Array(24);
  crypto.getRandomValues(arr);
  for (let i = 0; i < 24; i++) id += chars[arr[i] % chars.length];
  return id;
}

interface LoginAttempt {
  email: string;
  userId?: string;
  ipAddress: string;
  country?: string;
  city?: string;
  userAgent: string;
  status: "SUCCESS" | "FAILED" | "BLOCKED";
  failureReason?: string;
}

interface RiskAssessment {
  score: number;
  reasons: string[];
  blocked: boolean;
}

async function calculateRiskScore(
  userId: string | undefined,
  ip: string,
  country: string | undefined,
  userAgent: string
): Promise<RiskAssessment> {
  let score = 0;
  const reasons: string[] = [];

  if (userId) {
    const recentLogins = await db.queryMany(
      `SELECT DISTINCT ipAddress, country, createdAt FROM login_history
       WHERE userId = ? AND status = 'SUCCESS' AND createdAt > datetime('now', '-30 days')
       ORDER BY createdAt DESC LIMIT 50`,
      [userId]
    );

    const knownIPs = new Set(recentLogins.map((l) => l.ipAddress));
    const knownCountries = new Set(recentLogins.map((l) => l.country).filter(Boolean));

    if (recentLogins.length > 0 && !knownIPs.has(ip)) {
      score += 30;
      reasons.push("New IP address");
    }

    if (country && recentLogins.length > 0 && !knownCountries.has(country)) {
      score += 40;
      reasons.push("New country");
    }

    const lastSuccessful = recentLogins[0];
    if (lastSuccessful) {
      const lastTime = new Date(lastSuccessful.createdAt as string).getTime();
      const now = Date.now();
      const diffMinutes = (now - lastTime) / 60000;

      if (diffMinutes < 5 && country && lastSuccessful.country !== country) {
        score += 80;
        reasons.push("Impossible travel detected");
      }
    }

    const failedAttempts = await db.queryOne(
      `SELECT COUNT(*) as count FROM login_history
       WHERE userId = ? AND status = 'FAILED' AND createdAt > datetime('now', '-1 hour')`,
      [userId]
    );

    if ((failedAttempts?.count as number) >= 3) {
      score += 25;
      reasons.push("Multiple recent failures");
    }
  }

  const recentFromIP = await db.queryOne(
    `SELECT COUNT(*) as count FROM login_history
     WHERE ipAddress = ? AND status = 'FAILED' AND createdAt > datetime('now', '-1 hour')`,
    [ip]
  );

  if ((recentFromIP?.count as number) >= 10) {
    score += 50;
    reasons.push("High failure rate from IP");
  }

  if (!userAgent || userAgent.length < 10) {
    score += 15;
    reasons.push("Suspicious user agent");
  }

  const blockedCountries = (process.env.BLOCKED_COUNTRIES || "").split(",").filter(Boolean).map(c => c.trim().toUpperCase());
  if (country && blockedCountries.includes(country)) {
    score += 100;
    reasons.push("Blocked country");
  }

  return {
    score: Math.min(score, 100),
    reasons,
    blocked: score >= 80,
  };
}

export async function recordLoginAttempt(params: LoginAttempt): Promise<RiskAssessment> {
  const { email, userId, ipAddress, country, city, userAgent, status, failureReason } = params;

  const risk = await calculateRiskScore(userId, ipAddress, country, userAgent);

  await db.query(
    `INSERT INTO login_history (id, userId, email, ipAddress, country, city, deviceType, browser, os, status, failureReason, riskScore, metadata)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      cuid(),
      userId || null,
      email,
      ipAddress,
      country || null,
      city || null,
      getDeviceType(userAgent),
      getBrowser(userAgent),
      getOS(userAgent),
      status,
      failureReason || null,
      risk.score,
      JSON.stringify({ reasons: risk.reasons }),
    ]
  );

  return risk;
}

export async function getSuspiciousLogins(params?: {
  hours?: number;
  minRiskScore?: number;
  limit?: number;
}) {
  const { hours = 24, minRiskScore = 25, limit = 50 } = params || {};

  return db.queryMany(
    `SELECT lh.*, u.name as user_name, u.email as user_email
     FROM login_history lh
     LEFT JOIN users u ON lh.userId = u.id
     WHERE lh.riskScore >= ? AND lh.createdAt > datetime('now', '-' || ? || ' hours')
     ORDER BY lh.riskScore DESC, lh.createdAt DESC
     LIMIT ?`,
    [minRiskScore, String(hours), limit]
  );
}

export async function getLoginHistoryStats(hours: number = 24) {
  const stats = await db.queryOne(
    `SELECT
       COUNT(*) as total,
       SUM(CASE WHEN status = 'SUCCESS' THEN 1 ELSE 0 END) as successful,
       SUM(CASE WHEN status = 'FAILED' THEN 1 ELSE 0 END) as failed,
       SUM(CASE WHEN status = 'BLOCKED' THEN 1 ELSE 0 END) as blocked,
       AVG(riskScore) as avgRiskScore,
       MAX(riskScore) as maxRiskScore
     FROM login_history
     WHERE createdAt > datetime('now', '-' || ? || ' hours')`,
    [String(hours)]
  );

  const topIPs = await db.queryMany(
    `SELECT ipAddress, country, COUNT(*) as attempts,
            SUM(CASE WHEN status = 'FAILED' THEN 1 ELSE 0 END) as failures
     FROM login_history
     WHERE createdAt > datetime('now', '-' || ? || ' hours')
     GROUP BY ipAddress
     ORDER BY attempts DESC
     LIMIT 10`,
    [String(hours)]
  );

  const topCountries = await db.queryMany(
    `SELECT country, COUNT(*) as attempts,
            SUM(CASE WHEN status = 'SUCCESS' THEN 1 ELSE 0 END) as successful
     FROM login_history
     WHERE createdAt > datetime('now', '-' || ? || ' hours') AND country IS NOT NULL
     GROUP BY country
     ORDER BY attempts DESC
     LIMIT 10`,
    [String(hours)]
  );

  return { stats, topIPs, topCountries };
}

function getDeviceType(ua: string): string {
  if (/mobile|android|iphone/i.test(ua)) return "mobile";
  if (/ipad|tablet/i.test(ua)) return "tablet";
  return "desktop";
}

function getBrowser(ua: string): string {
  if (/chrome/i.test(ua) && !/edg/i.test(ua)) return "Chrome";
  if (/firefox/i.test(ua)) return "Firefox";
  if (/safari/i.test(ua)) return "Safari";
  if (/edg/i.test(ua)) return "Edge";
  return "Unknown";
}

function getOS(ua: string): string {
  if (/windows/i.test(ua)) return "Windows";
  if (/mac os/i.test(ua)) return "macOS";
  if (/linux/i.test(ua)) return "Linux";
  if (/android/i.test(ua)) return "Android";
  if (/iphone|ipad/i.test(ua)) return "iOS";
  return "Unknown";
}
