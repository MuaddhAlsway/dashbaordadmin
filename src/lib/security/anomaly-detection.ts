import { db } from "@/db";

export interface Anomaly {
  id: string;
  type: "login_velocity" | "geo_impossible" | "new_device" | "unusual_hour" | "brute_force" | "credential_stuffing" | "session_hijack";
  severity: "low" | "medium" | "high" | "critical";
  userId: string;
  details: Record<string, unknown>;
  detectedAt: Date;
  resolved: boolean;
}

export interface AnomalyDetectionResult {
  anomalies: Anomaly[];
  score: number;
  timestamp: Date;
}

const ANOMALY_THRESHOLDS = {
  LOGIN_VELOCITY: 5,
  GEO_DISTANCE_KM: 5000,
  UNUSUAL_HOUR_START: 2,
  UNUSUAL_HOUR_END: 5,
  BRUTE_FORCE_ATTEMPTS: 10,
  BRUTE_FORCE_WINDOW_MINUTES: 5,
  CREDENTIAL_STUFFING_UNIQUE_IPS: 20,
  CREDENTIAL_STUFFING_WINDOW_MINUTES: 10,
};

export async function detectAnomalies(
  userId: string,
  loginData?: {
    ip: string;
    userAgent: string;
    timestamp: Date;
    country?: string;
    city?: string;
  }
): Promise<AnomalyDetectionResult> {
  const anomalies: Anomaly[] = [];

  if (loginData) {
    const velocityAnomaly = await checkLoginVelocity(userId, loginData.timestamp);
    if (velocityAnomaly) anomalies.push(velocityAnomaly);

    const hourAnomaly = checkUnusualHour(loginData.timestamp, userId);
    if (hourAnomaly) anomalies.push(hourAnomaly);

    const deviceAnomaly = await checkNewDevice(userId, loginData.userAgent);
    if (deviceAnomaly) anomalies.push(deviceAnomaly);
  }

  const bruteForceAnomaly = await checkBruteForce(loginData?.ip || "unknown");
  if (bruteForceAnomaly) anomalies.push(bruteForceAnomaly);

  const stuffingAnomaly = await checkCredentialStuffing();
  if (stuffingAnomaly) anomalies.push(stuffingAnomaly);

  const score = calculateAnomalyScore(anomalies);

  return {
    anomalies,
    score,
    timestamp: new Date(),
  };
}

async function checkLoginVelocity(
  userId: string,
  currentTimestamp: Date
): Promise<Anomaly | null> {
  const windowStart = new Date(currentTimestamp.getTime() - 60 * 60 * 1000);

  const recentLogins = await db.auditLog.findMany({
    where: {
      userId,
      action: "LOGIN",
      createdAt: { gte: windowStart },
    },
  });

  if (recentLogins.length >= ANOMALY_THRESHOLDS.LOGIN_VELOCITY) {
    return {
      id: `anomaly-${Date.now()}-velocity`,
      type: "login_velocity",
      severity: "high",
      userId,
      details: {
        loginCount: recentLogins.length + 1,
        windowMinutes: 60,
        threshold: ANOMALY_THRESHOLDS.LOGIN_VELOCITY,
      },
      detectedAt: new Date(),
      resolved: false,
    };
  }

  return null;
}

function checkUnusualHour(
  timestamp: Date,
  userId: string
): Anomaly | null {
  const hour = timestamp.getHours();

  if (hour >= ANOMALY_THRESHOLDS.UNUSUAL_HOUR_START && hour <= ANOMALY_THRESHOLDS.UNUSUAL_HOUR_END) {
    return {
      id: `anomaly-${Date.now()}-hour`,
      type: "unusual_hour",
      severity: "medium",
      userId,
      details: {
        hour,
        threshold: `${ANOMALY_THRESHOLDS.UNUSUAL_HOUR_START}:00-${ANOMALY_THRESHOLDS.UNUSUAL_HOUR_END}:00`,
      },
      detectedAt: new Date(),
      resolved: false,
    };
  }

  return null;
}

async function checkNewDevice(
  userId: string,
  userAgent: string
): Promise<Anomaly | null> {
  const knownDevices = await db.queryMany(
    "SELECT * FROM devices WHERE userId = ? AND isActive = 1",
    [userId]
  );

  const isKnown = knownDevices.some(
    d => d.userAgent === userAgent || d.browser === extractBrowser(userAgent)
  );

  if (!isKnown && knownDevices.length > 0) {
    return {
      id: `anomaly-${Date.now()}-device`,
      type: "new_device",
      severity: "medium",
      userId,
      details: {
        userAgent,
        knownDevicesCount: knownDevices.length,
      },
      detectedAt: new Date(),
      resolved: false,
    };
  }

  return null;
}

async function checkBruteForce(ip: string): Promise<Anomaly | null> {
  if (ip === "unknown") return null;

  const windowStart = new Date(Date.now() - ANOMALY_THRESHOLDS.BRUTE_FORCE_WINDOW_MINUTES * 60 * 1000);

  const failedAttempts = await db.auditLog.findMany({
    where: {
      action: "FAILED_LOGIN",
      ipAddress: ip,
      createdAt: { gte: windowStart },
    },
  });

  if (failedAttempts.length >= ANOMALY_THRESHOLDS.BRUTE_FORCE_ATTEMPTS) {
    const uniqueUsers = new Set(failedAttempts.map(a => a.userId));

    return {
      id: `anomaly-${Date.now()}-brute`,
      type: "brute_force",
      severity: "critical",
      userId: "multiple",
      details: {
        ip,
        attemptCount: failedAttempts.length,
        uniqueUsers: uniqueUsers.size,
        windowMinutes: ANOMALY_THRESHOLDS.BRUTE_FORCE_WINDOW_MINUTES,
      },
      detectedAt: new Date(),
      resolved: false,
    };
  }

  return null;
}

async function checkCredentialStuffing(): Promise<Anomaly | null> {
  const windowStart = new Date(Date.now() - ANOMALY_THRESHOLDS.CREDENTIAL_STUFFING_WINDOW_MINUTES * 60 * 1000);

  const recentFailed = await db.auditLog.findMany({
    where: {
      action: "FAILED_LOGIN",
      createdAt: { gte: windowStart },
    },
    select: { ipAddress: true, userId: true },
  });

  const uniqueIPs = new Set(recentFailed.map(a => a.ipAddress));
  const uniqueUsers = new Set(recentFailed.map(a => a.userId));

  if (
    uniqueIPs.size >= ANOMALY_THRESHOLDS.CREDENTIAL_STUFFING_UNIQUE_IPS &&
    uniqueUsers.size >= 5
  ) {
    return {
      id: `anomaly-${Date.now()}-stuffing`,
      type: "credential_stuffing",
      severity: "critical",
      userId: "multiple",
      details: {
        uniqueIPs: uniqueIPs.size,
        uniqueUsers: uniqueUsers.size,
        totalAttempts: recentFailed.length,
        windowMinutes: ANOMALY_THRESHOLDS.CREDENTIAL_STUFFING_WINDOW_MINUTES,
      },
      detectedAt: new Date(),
      resolved: false,
    };
  }

  return null;
}

function calculateAnomalyScore(anomalies: Anomaly[]): number {
  if (anomalies.length === 0) return 0;

  const severityWeights = { low: 10, medium: 25, high: 50, critical: 100 };
  const maxPossible = anomalies.length * 100;
  const actualScore = anomalies.reduce((sum, a) => sum + severityWeights[a.severity], 0);

  return Math.min(100, Math.round((actualScore / maxPossible) * 100));
}

function extractBrowser(userAgent: string): string {
  if (userAgent.includes("Chrome")) return "Chrome";
  if (userAgent.includes("Firefox")) return "Firefox";
  if (userAgent.includes("Safari")) return "Safari";
  if (userAgent.includes("Edge")) return "Edge";
  if (userAgent.includes("Opera")) return "Opera";
  return "Unknown";
}

export async function getAnomalyHistory(
  userId?: string,
  limit: number = 50
): Promise<Anomaly[]> {
  let query = "SELECT * FROM audit_logs WHERE action IN ('FAILED_LOGIN', 'ACCOUNT_LOCKED') ORDER BY createdAt DESC";
  const params: unknown[] = [];

  if (userId) {
    query = "SELECT * FROM audit_logs WHERE userId = ? AND action IN ('FAILED_LOGIN', 'ACCOUNT_LOCKED') ORDER BY createdAt DESC";
    params.push(userId);
  }

  const logs = await db.queryMany(query, params);

  return logs.slice(0, limit).map(log => ({
    id: log.id,
    type: log.action === "ACCOUNT_LOCKED" ? "brute_force" : "login_velocity",
    severity: log.action === "ACCOUNT_LOCKED" ? "high" : "medium",
    userId: log.userId,
    details: log.details ? JSON.parse(log.details) : {},
    detectedAt: new Date(log.createdAt),
    resolved: false,
  }));
}
