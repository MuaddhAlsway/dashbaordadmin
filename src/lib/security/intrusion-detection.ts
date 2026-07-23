interface ThreatEvent {
  type: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  description: string;
  ipAddress: string;
  userAgent?: string;
  userId?: string;
  metadata?: Record<string, unknown>;
}

interface ThreatPattern {
  ip: string;
  count: number;
  firstSeen: number;
  lastSeen: number;
  types: Set<string>;
}

const THREAT_THRESHOLDS = {
  FAILED_LOGIN: { count: 5, windowMs: 15 * 60 * 1000, severity: "HIGH" as const },
  SQL_INJECTION: { count: 1, windowMs: 60 * 60 * 1000, severity: "CRITICAL" as const },
  XSS_ATTEMPT: { count: 1, windowMs: 60 * 60 * 1000, severity: "CRITICAL" as const },
  PATH_TRAVERSAL: { count: 1, windowMs: 60 * 60 * 1000, severity: "CRITICAL" as const },
  RATE_LIMIT_HIT: { count: 10, windowMs: 15 * 60 * 1000, severity: "HIGH" as const },
  BRUTE_FORCE: { count: 20, windowMs: 60 * 60 * 1000, severity: "CRITICAL" as const },
  SCANNER_DETECTED: { count: 3, windowMs: 10 * 60 * 1000, severity: "MEDIUM" as const },
};

const globalForThreat = globalThis as unknown as {
  threatPatterns?: Map<string, ThreatPattern>;
};

function getThreatPatterns(): Map<string, ThreatPattern> {
  if (!globalForThreat.threatPatterns) {
    globalForThreat.threatPatterns = new Map();
  }
  return globalForThreat.threatPatterns;
}

export function recordThreatEvent(event: ThreatEvent): void {
  trackPattern(event.ipAddress, event.type);

  const pattern = getThreatPatterns().get(event.ipAddress);
  if (pattern) {
    const threshold = THREAT_THRESHOLDS[event.type as keyof typeof THREAT_THRESHOLDS];
    if (threshold && pattern.count >= threshold.count) {
      const windowMs = threshold.windowMs;
      if (Date.now() - pattern.firstSeen < windowMs) {
        console.error(
          `[THREAT ESCALATION] IP: ${event.ipAddress} | Type: ${event.type} | Count: ${pattern.count} | Types: ${Array.from(pattern.types).join(", ")}`
        );
      }
    }
  }
}

function trackPattern(ip: string, type: string): void {
  const patterns = getThreatPatterns();
  const now = Date.now();
  const existing = patterns.get(ip);

  if (existing) {
    const windowMs = 60 * 60 * 1000;
    if (now - existing.firstSeen > windowMs) {
      patterns.set(ip, {
        ip,
        count: 1,
        firstSeen: now,
        lastSeen: now,
        types: new Set([type]),
      });
    } else {
      existing.count++;
      existing.lastSeen = now;
      existing.types.add(type);
    }
  } else {
    patterns.set(ip, {
      ip,
      count: 1,
      firstSeen: now,
      lastSeen: now,
      types: new Set([type]),
    });
  }
}

export function getThreatSummary(): {
  activeThreats: number;
  criticalEvents: number;
  blockedIPs: string[];
  recentEvents: Array<{
    type: string;
    severity: string;
    ipAddress: string;
    description: string | null;
    createdAt: Date;
  }>;
} {
  const patterns = getThreatPatterns();
  const blockedIPs: string[] = [];
  let activeThreats = 0;
  const now = Date.now();
  patterns.forEach((pattern, ip) => {
    if (pattern.count >= 20 && now - pattern.lastSeen < 60 * 60 * 1000) {
      blockedIPs.push(ip);
      activeThreats++;
    }
  });

  return {
    activeThreats,
    criticalEvents: 0,
    blockedIPs,
    recentEvents: [],
  };
}

export function isIPThreatBlocked(ip: string): boolean {
  const patterns = getThreatPatterns();
  const pattern = patterns.get(ip);
  if (!pattern) return false;
  return pattern.count >= 20 && Date.now() - pattern.lastSeen < 60 * 60 * 1000;
}
