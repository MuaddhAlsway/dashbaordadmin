import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { inspectRequest, validateRequestSignature } from "@/lib/security/waf";
import { getGeoLocation, isIPBlocked as isIPBlockedByEnv } from "@/lib/security/geo";
import { isIPThreatBlocked } from "@/lib/security/intrusion-detection";
import { getGeoBlockConfig, isIPBlocked, isCountryBlocked } from "@/lib/security/waf";

function getClientIp(request: NextRequest): string {
  return (
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  );
}

const securityHeaders: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "X-XSS-Protection": "1; mode=block",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), bluetooth=(), midi=(), usb=(), magnetometer=(), gyroscope=(), accelerometer=()",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains; preload",
  "X-DNS-Prefetch-Control": "on",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "credentialless",
  "X-Permitted-Cross-Domain-Policies": "none",
};

function getCSPHeader(): string {
  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data: https://fonts.gstatic.com",
    "connect-src 'self' https://challenges.cloudflare.com https://ip-api.com",
    "frame-src 'self' https://challenges.cloudflare.com",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    "media-src 'none'",
    "worker-src 'none'",
    "child-src 'none'",
  ].join("; ");
}

const rateLimitStore = new Map<string, { count: number; resetAt: number }>();
const loginRateLimitStore = new Map<string, { count: number; resetAt: number }>();

function checkGenericRateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = rateLimitStore.get(key);
  if (!entry || now > entry.resetAt) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return false;
  }
  entry.count++;
  return entry.count > max;
}

function checkLoginRateLimit(ip: string): boolean {
  const key = `login:${ip}`;
  const now = Date.now();
  const window = 15 * 60 * 1000;
  const max = 5;
  const entry = loginRateLimitStore.get(key);
  if (!entry || now > entry.resetAt) {
    loginRateLimitStore.set(key, { count: 1, resetAt: now + window });
    return false;
  }
  entry.count++;
  return entry.count > max;
}

const PUBLIC_PAGES = ["/login", "/register"];
const API_PUBLIC_PREFIXES = ["/api/auth/"];

function isApiPublic(pathname: string): boolean {
  return API_PUBLIC_PREFIXES.some((p) => pathname.startsWith(p));
}

async function readBodySafely(request: NextRequest): Promise<string | null> {
  try {
    if (request.method === "GET" || request.method === "HEAD") return null;
    const cloned = request.clone();
    const text = await cloned.text();
    return text.substring(0, 10240);
  } catch {
    return null;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const ip = getClientIp(request);
  const isApi = pathname.startsWith("/api");
  const isPage = !isApi;

  if (isIPThreatBlocked(ip)) {
    return new NextResponse(
      JSON.stringify({ error: "Access denied" }),
      { status: 403, headers: { "Content-Type": "application/json" } }
    );
  }

  if (isIPBlockedByEnv(ip)) {
    return new NextResponse(
      JSON.stringify({ error: "Access denied" }),
      { status: 403, headers: { "Content-Type": "application/json" } }
    );
  }

  // Geo block check via WAF config
  const geoConfig = getGeoBlockConfig();
  if (isIPBlocked(ip)) {
    return new NextResponse(
      JSON.stringify({ error: "IP blocked" }),
      { status: 403, headers: { "Content-Type": "application/json" } }
    );
  }

  try {
    const geo = await getGeoLocation(ip);
    if (geo.country && isCountryBlocked(geo.country)) {
      return new NextResponse(
        JSON.stringify({ error: "Region blocked" }),
        { status: 403, headers: { "Content-Type": "application/json" } }
      );
    }
  } catch {
    // Geo lookup failure should not block the request
  }

  const body = await readBodySafely(request);
  const wafResult = inspectRequest(pathname, body, Object.fromEntries(request.headers.entries()));
  if (wafResult.blocked) {
    console.error(`[WAF] Blocked ${wafResult.threatType} from ${ip} on ${pathname}`);
    return new NextResponse(
      JSON.stringify({ error: "Request blocked by security policy" }),
      { status: 403, headers: { "Content-Type": "application/json" } }
    );
  }

  // Request signing validation for mutating API requests
  if (isApi && ["POST", "PUT", "DELETE", "PATCH"].includes(request.method)) {
    const signature = request.headers.get("x-request-signature");
    const timestamp = request.headers.get("x-request-timestamp");
    
    if (signature && timestamp) {
      const isValid = await validateRequestSignature(
        request.method,
        pathname,
        timestamp,
        signature
      );
      if (!isValid) {
        return new NextResponse(
          JSON.stringify({ error: "Invalid request signature" }),
          { status: 403, headers: { "Content-Type": "application/json" } }
        );
      }
    }
  }

  if (isApi) {
    const bodyLimit = 1024 * 1024;
    const contentLength = parseInt(request.headers.get("content-length") || "0", 10);
    if (contentLength > bodyLimit) {
      return new NextResponse(
        JSON.stringify({ error: "Request too large" }),
        { status: 413, headers: { "Content-Type": "application/json" } }
      );
    }

    if (!isApiPublic(pathname)) {
      if (checkGenericRateLimit(`api:${ip}`, 100, 60 * 1000)) {
        return new NextResponse(
          JSON.stringify({ error: "Rate limit exceeded" }),
          { status: 429, headers: { "Content-Type": "application/json", "Retry-After": "60" } }
        );
      }
    }
  }

  if (pathname === "/api/auth/login" || pathname === "/login" || pathname === "/register") {
    if (checkLoginRateLimit(ip)) {
      return new NextResponse(
        JSON.stringify({ error: "Too many login attempts. Please try again later." }),
        { status: 429, headers: { "Content-Type": "application/json", "Retry-After": "900" } }
      );
    }
  }

  if (request.nextUrl.protocol === "http:" && process.env.NODE_ENV === "production") {
    const httpsUrl = request.nextUrl.clone();
    httpsUrl.protocol = "https:";
    return NextResponse.redirect(httpsUrl);
  }

  const response = NextResponse.next();

  response.headers.set("X-Request-ID", crypto.randomUUID());
  response.headers.set("X-Content-Type-Options", "nosniff");

  if (isPage) {
    Object.entries(securityHeaders).forEach(([key, value]) => {
      response.headers.set(key, value);
    });
    response.headers.set("Content-Security-Policy", getCSPHeader());
    response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  }

  if (isApi) {
    response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
    response.headers.set("Pragma", "no-cache");
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|public/).*)"],
};
