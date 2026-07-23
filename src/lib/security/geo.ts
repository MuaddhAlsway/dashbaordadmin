const BLOCKED_COUNTRIES: Set<string> = new Set(
  (process.env.BLOCKED_COUNTRIES || "").split(",").filter(Boolean).map((c) => c.trim().toUpperCase())
);

const ALLOWED_COUNTRIES: Set<string> = new Set(
  (process.env.ALLOWED_COUNTRIES || "").split(",").filter(Boolean).map((c) => c.trim().toUpperCase())
);

interface GeoResult {
  country: string;
  city?: string;
  region?: string;
  timezone?: string;
  isp?: string;
  isBlocked: boolean;
  isAllowed: boolean;
}

export async function getGeoLocation(ip: string): Promise<GeoResult> {
  const defaultResult: GeoResult = {
    country: "UNKNOWN",
    isBlocked: false,
    isAllowed: true,
  };

  if (!ip || ip === "unknown" || ip === "127.0.0.1" || ip === "::1" || ip.startsWith("192.168.") || ip.startsWith("10.")) {
    return defaultResult;
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);

    const response = await fetch(`http://ip-api.com/json/${ip}?fields=status,country,countryCode,city,region,timezone,isp`, {
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!response.ok) return defaultResult;

    const data = await response.json();
    if (data.status !== "success") return defaultResult;

    const countryCode = data.countryCode?.toUpperCase() || "UNKNOWN";

    return {
      country: countryCode,
      city: data.city,
      region: data.region,
      timezone: data.timezone,
      isp: data.isp,
      isBlocked: BLOCKED_COUNTRIES.has(countryCode),
      isAllowed: ALLOWED_COUNTRIES.size === 0 || ALLOWED_COUNTRIES.has(countryCode),
    };
  } catch {
    return defaultResult;
  }
}

export function isIPBlocked(ip: string): boolean {
  const blockedIPs = (process.env.BLOCKED_IPS || "").split(",").filter(Boolean);
  return blockedIPs.some((blocked) => ip.includes(blocked.trim()));
}

export function isVPNOrProxy(ip: string): boolean {
  const suspiciousRanges = [
    /^10\./,
    /^172\.(1[6-9]|2[0-9]|3[01])\./,
    /^192\.168\./,
    /^127\./,
  ];
  return suspiciousRanges.some((range) => range.test(ip));
}
