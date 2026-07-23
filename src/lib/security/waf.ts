const SQL_INJECTION_PATTERNS = [
  /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|EXECUTE|UNION|DECLARE|CAST|CONVERT|TRUNCATE)\b)/i,
  /(--|\/\*|\*\/|xp_|sp_)/i,
  /('(\s)*(OR|AND)(\s)*')/i,
  /(\b(OR|AND)(\s)+\d+(\s)*(=|>|<|>=|<=|!=))(\b)/i,
  /(CHAR\(|CONCAT\(|GROUP_CONCAT\()/i,
  /(0x[0-9a-f]+)/i,
];

const XSS_PATTERNS = [
  /<script\b[^>]*>[\s\S]*?<\/script>/i,
  /javascript\s*:/i,
  /on\w+\s*=\s*["'][^"']*["']/i,
  /<iframe\b/i,
  /<object\b/i,
  /<embed\b/i,
  /<svg\b[^>]*on\w+/i,
  /eval\s*\(/i,
  /document\.(cookie|write|location)/i,
  /window\.(location|open)/i,
  /<img[^>]+src\s*=\s*["']?\s*javascript:/i,
  /expression\s*\(/i,
  /data\s*:\s*text\/html/i,
];

const PATH_TRAVERSAL_PATTERNS = [
  /\.\.\//,
  /\.\.\\/,
  /%2e%2e/i,
  /%252e%252e/i,
  /\.\.%2f/i,
  /\.\.%5c/i,
  /\/etc\/passwd/i,
  /\/etc\/shadow/i,
  /\/proc\/self/i,
  /\/windows\/system32/i,
  /\/win\.ini/i,
];

const SCANNER_PATTERNS = [
  /nikto/i,
  /sqlmap/i,
  /nmap/i,
  /masscan/i,
  /dirbuster/i,
  /gobuster/i,
  /wfuzz/i,
  /burpsuite/i,
  /acunetix/i,
  /nessus/i,
  /openvas/i,
  /metasploit/i,
];

const COMMAND_INJECTION_PATTERNS = [
  /;\s*(ls|cat|echo|rm|mv|cp|chmod|chown|wget|curl|bash|sh|python|perl|ruby|node|php|java)/i,
  /\|\s*(ls|cat|echo|rm|mv|cp|chmod|chown|wget|curl|bash|sh|python|perl|ruby|node|php|java)/i,
  /`[^`]*`/i,
  /\$\([^)]*\)/i,
  /\$\{[^}]*\}/i,
  /&&\s*(ls|cat|echo|rm|mv|cp|chmod|chown|wget|curl|bash|sh)/i,
  /\n\s*(ls|cat|echo|rm|mv|cp|chmod|chown|wget|curl|bash|sh)/i,
];

const DIRECTORY_ENUMERATION_PATTERNS = [
  /\.env/i,
  /\.git/i,
  /\.svn/i,
  /\.htaccess/i,
  /\.htpasswd/i,
  /wp-admin/i,
  /wp-login/i,
  /phpmyadmin/i,
  /admin\.php/i,
  /config\.php/i,
  /setup\.php/i,
  /install\.php/i,
  /backup\.sql/i,
  /database\.sql/i,
  /dump\.sql/i,
];

const NMAPPATTERNS = [
  /[\/\-\s]nmap/i,
  /[\/\-\s]masscan/i,
  /[\/\-\s]zmap/i,
  /[\/\-\s]unicornscan/i,
  /[\/\-\s]nmap\s+-[sS]/i,
  /[\/\-\s]nmap\s+-[oO]/i,
];

const NIKTOPATTERNS = [
  /[\/\-\s]nikto/i,
  /[\/\-\s]nikto\s+-/i,
  /nikto\s+-h/i,
  /nikto\s+-p/i,
  /nikto\s+-o/i,
];

interface WAFResult {
  blocked: boolean;
  threatType: string | null;
  severity: string;
  matchedPattern?: string;
}

export function inspectRequest(
  url: string,
  body: string | null,
  headers: Record<string, string>,
  options?: { blockedCountries?: string[]; clientCountry?: string }
): WAFResult {
  const targetInput = `${url} ${body || ""}`;

  // Check SQL injection
  for (const pattern of SQL_INJECTION_PATTERNS) {
    if (pattern.test(targetInput)) {
      return { blocked: true, threatType: "SQL_INJECTION", severity: "CRITICAL", matchedPattern: pattern.source };
    }
  }

  // Check XSS
  for (const pattern of XSS_PATTERNS) {
    if (pattern.test(targetInput)) {
      return { blocked: true, threatType: "XSS_ATTEMPT", severity: "CRITICAL", matchedPattern: pattern.source };
    }
  }

  // Check path traversal
  for (const pattern of PATH_TRAVERSAL_PATTERNS) {
    if (pattern.test(targetInput)) {
      return { blocked: true, threatType: "PATH_TRAVERSAL", severity: "CRITICAL", matchedPattern: pattern.source };
    }
  }

  // Check command injection
  for (const pattern of COMMAND_INJECTION_PATTERNS) {
    if (pattern.test(targetInput)) {
      return { blocked: true, threatType: "COMMAND_INJECTION", severity: "CRITICAL", matchedPattern: pattern.source };
    }
  }

  // Check directory enumeration
  for (const pattern of DIRECTORY_ENUMERATION_PATTERNS) {
    if (pattern.test(url)) {
      return { blocked: true, threatType: "DIRECTORY_ENUMERATION", severity: "HIGH", matchedPattern: pattern.source };
    }
  }

  // Check scanner detection (enhanced)
  const ua = headers["user-agent"] || "";
  for (const pattern of [...SCANNER_PATTERNS, ...NMAPPATTERNS, ...NIKTOPATTERNS]) {
    if (pattern.test(ua)) {
      return { blocked: true, threatType: "SCANNER_DETECTED", severity: "MEDIUM", matchedPattern: pattern.source };
    }
  }

  // Check suspicious user agent
  if (!ua || ua.length < 10) {
    return { blocked: true, threatType: "SUSPICIOUS_UA", severity: "LOW" };
  }

  // Geo blocking
  if (options?.blockedCountries && options?.clientCountry) {
    if (options.blockedCountries.includes(options.clientCountry)) {
      return { blocked: true, threatType: "GEO_BLOCKED", severity: "MEDIUM" };
    }
  }

  return { blocked: false, threatType: null, severity: "NONE" };
}

export interface GeoBlockConfig {
  blockedCountries: string[];
  blockedIPs: string[];
  allowedCountries?: string[];
}

let geoBlockConfig: GeoBlockConfig = {
  blockedCountries: [],
  blockedIPs: [],
};

export function updateGeoBlockConfig(config: Partial<GeoBlockConfig>) {
  geoBlockConfig = { ...geoBlockConfig, ...config };
}

export function getGeoBlockConfig(): GeoBlockConfig {
  return { ...geoBlockConfig };
}

export function isIPBlocked(ip: string): boolean {
  return geoBlockConfig.blockedIPs.includes(ip);
}

export function isCountryBlocked(country: string): boolean {
  return geoBlockConfig.blockedCountries.includes(country);
}

export async function generateRequestSignatureAsync(method: string, url: string, timestamp: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = encoder.encode(process.env.REQUEST_SIGNING_KEY || "default-signing-key");
  const data = encoder.encode(`${method}:${url}:${timestamp}`);

  const cryptoKey = await crypto.subtle.importKey(
    "raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );

  const sig = await crypto.subtle.sign("HMAC", cryptoKey, data);
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function validateRequestSignature(
  method: string,
  url: string,
  timestamp: string,
  signature: string,
  maxAgeMs: number = 5 * 60 * 1000
): Promise<boolean> {
  const ts = parseInt(timestamp, 10);
  if (isNaN(ts) || Math.abs(Date.now() - ts) > maxAgeMs) {
    return false;
  }

  const expected = await generateRequestSignatureAsync(method, url, timestamp);
  return signature === expected;
}
