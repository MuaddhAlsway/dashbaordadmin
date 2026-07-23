import { db } from "@/db";
import { verifyPassword } from "@/lib/password";
import { checkRateLimit } from "@/lib/rate-limit";
import { createAuditLog } from "@/lib/audit";
import { createSession, revokeAllUserTokens } from "@/lib/security/sessions";
import { recordLoginAttempt } from "@/lib/security/suspicious-login";
import { getGeoLocation } from "@/lib/security/geo";
import type { Role } from "@/types";

const JWT_SECRET = process.env.JWT_SECRET || "change-this-jwt-secret";
const SESSION_MAX_AGE = 86400;
const COOKIE_NAME = "__Secure-next-auth.session-token";
const COOKIE_OPTIONS = "HttpOnly; Secure; SameSite=Lax; Path=/";

interface JWTHeader {
  alg: string;
  typ: string;
}

interface JWTClaims {
  sub: string;
  email: string;
  name: string | null;
  role: Role;
  avatar: string | null;
  twoFactorEnabled: boolean;
  iat: number;
  exp: number;
}

function base64urlEncode(input: string): string {
  return btoa(unescape(encodeURIComponent(input)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function base64urlEncodeBytes(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function base64urlDecode(input: string): string {
  let base64 = input.replace(/-/g, "+").replace(/_/g, "/");
  while (base64.length % 4) base64 += "=";
  return decodeURIComponent(
    atob(base64)
      .split("")
      .map((c) => "%" + c.charCodeAt(0).toString(16).padStart(2, "0"))
      .join("")
  );
}

async function getKey(): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(JWT_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

export async function signJWT(payload: Omit<JWTClaims, "iat" | "exp">): Promise<string> {
  const header: JWTHeader = { alg: "HS256", typ: "JWT" };
  const now = Math.floor(Date.now() / 1000);
  const claims: JWTClaims = { ...payload, iat: now, exp: now + SESSION_MAX_AGE };

  const encodedHeader = base64urlEncode(JSON.stringify(header));
  const encodedClaims = base64urlEncode(JSON.stringify(claims));
  const dataToSign = `${encodedHeader}.${encodedClaims}`;

  const key = await getKey();
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(dataToSign));
  const encodedSig = base64urlEncodeBytes(new Uint8Array(signature));

  return `${dataToSign}.${encodedSig}`;
}

export async function verifyJWT(token: string): Promise<JWTClaims | null> {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;

    const [encodedHeader, encodedClaims, encodedSig] = parts;
    const dataToVerify = `${encodedHeader}.${encodedClaims}`;

    const key = await getKey();
    const sigBinary = atob(encodedSig.replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, ""));
    const sigBytes = new Uint8Array(sigBinary.length);
    for (let i = 0; i < sigBinary.length; i++) {
      sigBytes[i] = sigBinary.charCodeAt(i);
    }

    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      sigBytes,
      new TextEncoder().encode(dataToVerify)
    );
    if (!valid) return null;

    const claims = JSON.parse(base64urlDecode(encodedClaims)) as JWTClaims;
    if (claims.exp < Math.floor(Date.now() / 1000)) return null;

    return claims;
  } catch {
    return null;
  }
}

function getTokenFromRequest(request: Request): string | null {
  const cookieHeader = request.headers.get("cookie") || "";
  const cookies = cookieHeader.split(";").map((c) => c.trim());

  for (const cookie of cookies) {
    if (cookie.startsWith(`${COOKIE_NAME}=`)) {
      return cookie.substring(COOKIE_NAME.length + 1);
    }
  }

  const authHeader = request.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    return authHeader.substring(7);
  }

  return null;
}

export async function getCurrentUser(request: Request) {
  const token = getTokenFromRequest(request);
  if (!token) return null;
  return verifyJWT(token);
}

export async function loginHandler(params: {
  email: string;
  password: string;
  ip: string;
  userAgent: string;
  twoFactorToken?: string;
}): Promise<{
  success: boolean;
  token?: string;
  error?: string;
  user?: { id: string; email: string; name: string | null; role: string; avatar: string | null };
  requiresTwoFactor?: boolean;
  partialToken?: string;
}> {
  const { email, password, ip, userAgent, twoFactorToken } = params;

  const rateLimitKey = `login:${email}`;
  const rateLimit = await checkRateLimit(rateLimitKey, 5, 15 * 60 * 1000);

  if (!rateLimit.allowed) {
    await createAuditLog({ action: "FAILED_LOGIN", details: "Rate limit exceeded", status: "BLOCKED", ipAddress: ip, userAgent });
    await recordLoginAttempt({ email, ipAddress: ip, userAgent, status: "BLOCKED", failureReason: "Rate limit exceeded" });
    return { success: false, error: "Too many login attempts. Please try again later." };
  }

  const user = await db.user.findUnique({ where: { email } });

  if (!user) {
    await createAuditLog({ action: "FAILED_LOGIN", details: `User not found: ${email}`, status: "FAILED", ipAddress: ip, userAgent });
    await recordLoginAttempt({ email, ipAddress: ip, userAgent, status: "FAILED", failureReason: "User not found" });
    return { success: false, error: "Invalid email or password." };
  }

  if (!user.isActive) {
    await createAuditLog({ userId: user.id, action: "FAILED_LOGIN", details: "Account disabled", status: "FAILED", ipAddress: ip, userAgent });
    await recordLoginAttempt({ email, userId: user.id, ipAddress: ip, userAgent, status: "FAILED", failureReason: "Account disabled" });
    return { success: false, error: "Account is disabled." };
  }

  if (user.lockedUntil && user.lockedUntil > new Date()) {
    await createAuditLog({ userId: user.id, action: "FAILED_LOGIN", details: "Account locked", status: "BLOCKED", ipAddress: ip, userAgent });
    await recordLoginAttempt({ email, userId: user.id, ipAddress: ip, userAgent, status: "BLOCKED", failureReason: "Account locked" });
    return { success: false, error: "Account is temporarily locked. Please try again later." };
  }

  const isValid = await verifyPassword(password, user.passwordHash);

  if (!isValid) {
    const newAttempts = user.failedLoginAttempts + 1;
    const lockUntil = newAttempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null;

    await db.user.update({ where: { id: user.id }, data: { failedLoginAttempts: newAttempts, lockedUntil } });
    await createAuditLog({ userId: user.id, action: "FAILED_LOGIN", details: `Invalid password (attempt ${newAttempts}/5)`, status: "FAILED", ipAddress: ip, userAgent });

    const geo = await getGeoLocation(ip);
    await recordLoginAttempt({ email, userId: user.id, ipAddress: ip, country: geo.country, city: geo.city, userAgent, status: "FAILED", failureReason: "Invalid password" });
    return { success: false, error: "Invalid email or password." };
  }

  await db.user.update({ where: { id: user.id }, data: { failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: new Date() } });

  const geo = await getGeoLocation(ip);
  const loginRisk = await recordLoginAttempt({ email, userId: user.id, ipAddress: ip, country: geo.country, city: geo.city, userAgent, status: "SUCCESS" });

  await createAuditLog({ userId: user.id, action: "LOGIN", details: `Successful login from ${geo.country || "unknown"} (${ip})${loginRisk.score > 25 ? ` [Risk: ${loginRisk.score}]` : ""}`, ipAddress: ip, userAgent, status: "SUCCESS" });

  if (user.twoFactorEnabled) {
    if (!twoFactorToken) {
      const partialToken = await signJWT({
        sub: user.id,
        email: user.email,
        name: user.name,
        role: user.role as Role,
        avatar: user.avatar,
        twoFactorEnabled: true,
      });

      return {
        success: false,
        requiresTwoFactor: true,
        partialToken,
        error: "Please enter your 2FA code",
      };
    }

    const { verifyTOTP } = await import("@/lib/security/totp");
    const isValidTOTP = verifyTOTP(twoFactorToken, user.twoFactorSecret || "");

    if (!isValidTOTP) {
      const { verifyBackupCode } = await import("@/lib/security/backup-codes");
      const hashedCodes: string[] = user.backupCodes ? JSON.parse(user.backupCodes) : [];
      const backupResult = verifyBackupCode(twoFactorToken, hashedCodes);

      if (!backupResult.valid) {
        return { success: false, error: "Invalid 2FA code" };
      }

      await db.user.update({
        where: { id: user.id },
        data: { backupCodes: JSON.stringify(hashedCodes) },
      });
    }
  }

  await createSession({ userId: user.id, ipAddress: ip, userAgent, country: geo.country, city: geo.city });

  const token = await signJWT({
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role as Role,
    avatar: user.avatar,
    twoFactorEnabled: user.twoFactorEnabled,
  });

  return {
    success: true,
    token,
    user: { id: user.id, email: user.email, name: user.name, role: user.role, avatar: user.avatar },
  };
}

export async function logoutHandler(userId: string): Promise<{ success: boolean }> {
  await revokeAllUserTokens(userId);
  return { success: true };
}

export { COOKIE_NAME, COOKIE_OPTIONS, SESSION_MAX_AGE };
