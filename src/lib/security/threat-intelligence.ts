import { db } from "@/db";

export interface ThreatEntry {
  ip: string;
  score: number;
  country: string;
  ISP: string;
  isVPN: boolean;
  isProxy: boolean;
  isTor: boolean;
  lastSeen: Date;
  tags: string[];
}

const THREAT_DATABASE: Map<string, ThreatEntry> = new Map();

const KNOWN_VPN_RANGES = [
  "10.0.0.0/8",
  "172.16.0.0/12",
  "192.168.0.0/16",
];

const KNOWN_TOR_EXIT_NODES = [
  "198.51.100.0/24",
  "203.0.113.0/24",
];

export async function checkIPReputation(
  ip: string
): Promise<{
  score: number;
  isThreat: boolean;
  isVPN: boolean;
  isTor: boolean;
  country: string;
  isp: string;
  tags: string[];
  source: string;
}> {
  const existing = THREAT_DATABASE.get(ip);
  if (existing) {
    return {
      score: existing.score,
      isThreat: existing.score > 75,
      isVPN: existing.isVPN,
      isTor: existing.isTor,
      country: existing.country,
      isp: existing.ISP,
      tags: existing.tags,
      source: "cache",
    };
  }

  const score = calculateBaseScore(ip);
  const isVPN = isIPInRanges(ip, KNOWN_VPN_RANGES);
  const isTor = isIPInRanges(ip, KNOWN_TOR_EXIT_NODES);

  return {
    score,
    isThreat: score > 75,
    isVPN,
    isTor,
    country: "Unknown",
    isp: "Unknown",
    tags: [],
    source: "computed",
  };
}

export async function reportThreat(
  ip: string,
  reason: string,
  severity: "low" | "medium" | "high" | "critical"
): Promise<void> {
  const scoreMap = { low: 25, medium: 50, high: 75, critical: 100 };
  const existing = THREAT_DATABASE.get(ip);

  const newScore = Math.min(
    100,
    (existing?.score || 0) + scoreMap[severity]
  );

  THREAT_DATABASE.set(ip, {
    ip,
    score: newScore,
    country: existing?.country || "Unknown",
    ISP: existing?.ISP || "Unknown",
    isVPN: existing?.isVPN || false,
    isProxy: existing?.isProxy || false,
    isTor: existing?.isTor || false,
    lastSeen: new Date(),
    tags: [...(existing?.tags || []), reason],
  });

  await db.query(
    `INSERT INTO audit_logs (id, userId, action, resource, resourceId, details, createdAt, immutableHash)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      `threat-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      "system",
      "IP_BLOCKED",
      "threat-intelligence",
      ip,
      JSON.stringify({ reason, severity, newScore }),
      new Date().toISOString(),
      "threat-report-hash",
    ]
  );
}

export async function getThreatFeed(): Promise<{
  totalIPs: number;
  byScore: Record<string, number>;
  recentThreats: ThreatEntry[];
}> {
  const entries = Array.from(THREAT_DATABASE.values());
  const byScore: Record<string, number> = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
  };

  for (const entry of entries) {
    if (entry.score >= 90) byScore.critical++;
    else if (entry.score >= 75) byScore.high++;
    else if (entry.score >= 50) byScore.medium++;
    else byScore.low++;
  }

  return {
    totalIPs: entries.length,
    byScore,
    recentThreats: entries.sort((a, b) => b.lastSeen.getTime() - a.lastSeen.getTime()).slice(0, 50),
  };
}

export async function blockIP(
  ip: string,
  reason: string,
  duration?: number
): Promise<void> {
  await reportThreat(ip, `blocked: ${reason}`, "critical");
}

export async function unblockIP(ip: string): Promise<void> {
  THREAT_DATABASE.delete(ip);
}

export async function getBlockedIPs(): Promise<ThreatEntry[]> {
  return Array.from(THREAT_DATABASE.values()).filter(e => e.score >= 75);
}

function calculateBaseScore(ip: string): number {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4) return 50;

  if (parts[0] === 10 || parts[0] === 172 || parts[0] === 192) return 10;
  if (parts[0] === 0 || parts[0] === 127) return 5;
  if (parts[0] >= 224) return 80;

  const hash = parts.reduce((acc, p) => acc * 256 + p, 0);
  return hash % 40;
}

function isIPInRanges(ip: string, ranges: string[]): boolean {
  return ranges.some(range => {
    const [rangeIP, cidr] = range.split("/");
    const cidrNum = parseInt(cidr || "32", 10);
    const ipNum = ipToNumber(ip);
    const rangeNum = ipToNumber(rangeIP);
    const mask = ~((1 << (32 - cidrNum)) - 1);
    return (ipNum & mask) === (rangeNum & mask);
  });
}

function ipToNumber(ip: string): number {
  return ip.split(".").reduce((acc, octet) => (acc << 8) + parseInt(octet, 10), 0) >>> 0;
}
