const CSRF_SECRET = process.env.CSRF_SECRET || process.env.NEXTAUTH_SECRET || "csrf-fallback-secret";
const CSRF_TOKEN_LENGTH = 32;
const CSRF_COOKIE_NAME = "__csrf";
const CSRF_HEADER_NAME = "x-csrf-token";
const CSRF_TOKEN_MAX_AGE = 60 * 60 * 1000;

interface CSRFTokenPayload {
  token: string;
  createdAt: number;
  fingerprint: string;
}

function generateToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CSRF_TOKEN_LENGTH));
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function createFingerprint(request: Request): string {
  const userAgent = request.headers.get("user-agent") || "";
  const accept = request.headers.get("accept-language") || "";
  const origin = request.headers.get("origin") || "";
  const encoder = new TextEncoder();
  const data = encoder.encode(`${userAgent}:${accept}:${origin}`);

  return crypto.subtle.digest("SHA-256", data).then((hash) => {
    return Array.from(new Uint8Array(hash).slice(0, 16))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }) as unknown as string;
}

function syncCreateFingerprint(userAgent: string, acceptLanguage: string, origin: string): string {
  let hash = 0;
  const str = `${userAgent}:${acceptLanguage}:${origin}`;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash |= 0;
  }
  return Math.abs(hash).toString(16).padStart(16, "0").slice(0, 16);
}

async function signPayload(payload: CSRFTokenPayload): Promise<string> {
  const data = JSON.stringify(payload);
  const encoded = btoa(unescape(encodeURIComponent(data)));

  const encoder = new TextEncoder();
  const keyData = encoder.encode(CSRF_SECRET);
  const key = await crypto.subtle.importKey("raw", keyData, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(encoded));
  const signature = Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  return `${encoded}.${signature}`;
}

async function unsignPayload(signed: string): Promise<CSRFTokenPayload | null> {
  try {
    const [encoded, signature] = signed.split(".");
    if (!encoded || !signature) return null;

    const encoder = new TextEncoder();
    const keyData = encoder.encode(CSRF_SECRET);
    const key = await crypto.subtle.importKey("raw", keyData, { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);

    const sigBytes = new Uint8Array(signature.match(/.{1,2}/g)!.map((byte) => parseInt(byte, 16)));
    const valid = await crypto.subtle.verify("HMAC", key, sigBytes, encoder.encode(encoded));

    if (!valid) return null;

    const data = decodeURIComponent(escape(atob(encoded)));
    return JSON.parse(data) as CSRFTokenPayload;
  } catch {
    return null;
  }
}

export async function generateCSRFToken(request: Request): Promise<string> {
  const userAgent = request.headers.get("user-agent") || "";
  const accept = request.headers.get("accept-language") || "";
  const origin = request.headers.get("origin") || "";
  const fingerprint = syncCreateFingerprint(userAgent, accept, origin);
  const token = generateToken();
  const payload: CSRFTokenPayload = {
    token,
    createdAt: Date.now(),
    fingerprint,
  };

  return signPayload(payload);
}

export async function validateCSRFToken(
  request: Request,
  tokenFromInput: string | null
): Promise<{ valid: boolean; error?: string }> {
  const tokenFromCookie = request.headers
    .get("cookie")
    ?.split(";")
    .find((c) => c.trim().startsWith(`${CSRF_COOKIE_NAME}=`))
    ?.split("=")
    .slice(1)
    .join("=");

  if (!tokenFromCookie || !tokenFromInput) {
    return { valid: false, error: "CSRF token missing" };
  }

  if (tokenFromCookie !== tokenFromInput) {
    return { valid: false, error: "CSRF token mismatch" };
  }

  const payload = await unsignPayload(tokenFromCookie);
  if (!payload) {
    return { valid: false, error: "CSRF token invalid" };
  }

  if (Date.now() - payload.createdAt > CSRF_TOKEN_MAX_AGE) {
    return { valid: false, error: "CSRF token expired" };
  }

  const userAgent = request.headers.get("user-agent") || "";
  const accept = request.headers.get("accept-language") || "";
  const origin = request.headers.get("origin") || "";
  const fingerprint = syncCreateFingerprint(userAgent, accept, origin);

  if (payload.fingerprint !== fingerprint) {
    return { valid: false, error: "CSRF fingerprint mismatch" };
  }

  return { valid: true };
}

export { CSRF_COOKIE_NAME, CSRF_HEADER_NAME };
