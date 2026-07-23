interface SecretEntry {
  name: string;
  value: string;
  category: "auth" | "encryption" | "api" | "database" | "general";
  lastRotated: Date;
  expiresAt?: Date;
  rotationPolicyDays?: number;
}

const SECRET_REGISTRY: Map<string, SecretEntry> = new Map();

function registry(): Map<string, SecretEntry> {
  if (SECRET_REGISTRY.size === 0) {
    registerSecret("NEXTAUTH_SECRET", process.env.NEXTAUTH_SECRET || "", "auth", 90);
    registerSecret("JWT_SECRET", process.env.JWT_SECRET || "", "auth", 90);
    registerSecret("CSRF_SECRET", process.env.CSRF_SECRET || "", "auth", 90);
    registerSecret("FIELD_ENCRYPTION_KEY", process.env.FIELD_ENCRYPTION_KEY || "", "encryption", 180);
    registerSecret("SEARCH_HASH_SALT", process.env.SEARCH_HASH_SALT || "", "encryption", 365);
    registerSecret("REQUEST_SIGNING_KEY", process.env.REQUEST_SIGNING_KEY || "", "auth", 90);
    registerSecret("TURSO_AUTH_TOKEN", process.env.TURSO_AUTH_TOKEN || "", "database", 180);
    registerSecret("TURNSTILE_SECRET_KEY", process.env.TURNSTILE_SECRET_KEY || "", "api", 365);
  }
  return SECRET_REGISTRY;
}

function registerSecret(
  name: string,
  value: string,
  category: SecretEntry["category"],
  rotationDays?: number
): void {
  SECRET_REGISTRY.set(name, {
    name,
    value,
    category,
    lastRotated: new Date(),
    expiresAt: rotationDays
      ? new Date(Date.now() + rotationDays * 86400000)
      : undefined,
    rotationPolicyDays: rotationDays,
  });
}

export function getSecretStatus() {
  const reg = registry();
  const now = Date.now();
  const secrets: Array<{
    name: string;
    category: string;
    configured: boolean;
    lastRotated: Date;
    expiresAt?: Date;
    daysUntilExpiry?: number;
    needsRotation: boolean;
    masked: string;
  }> = [];

  reg.forEach((entry) => {
    const daysUntilExpiry = entry.expiresAt
      ? Math.ceil((entry.expiresAt.getTime() - now) / 86400000)
      : undefined;
    const needsRotation = daysUntilExpiry !== undefined && daysUntilExpiry <= 14;

    secrets.push({
      name: entry.name,
      category: entry.category,
      configured: entry.value.length > 0,
      lastRotated: entry.lastRotated,
      expiresAt: entry.expiresAt,
      daysUntilExpiry,
      needsRotation,
      masked: maskSecret(entry.value),
    });
  });

  return {
    secrets,
    totalConfigured: secrets.filter((s) => s.configured).length,
    totalExpired: secrets.filter((s) => s.daysUntilExpiry !== undefined && s.daysUntilExpiry <= 0).length,
    totalNeedsRotation: secrets.filter((s) => s.needsRotation).length,
  };
}

export function generateNewSecret(length: number = 64): string {
  const arr = new Uint8Array(length);
  crypto.getRandomValues(arr);
  let binary = "";
  for (let i = 0; i < arr.length; i++) binary += String.fromCharCode(arr[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function rotateSecret(
  name: string,
  newValue: string
): { success: boolean; error?: string } {
  const reg = registry();
  const existing = reg.get(name);
  if (!existing) {
    return { success: false, error: `Secret '${name}' not found in registry` };
  }

  registerSecret(name, newValue, existing.category, existing.rotationPolicyDays);

  return {
    success: true,
    error: undefined,
  };
}

export function getSecretStrength(value: string): {
  score: number;
  feedback: string[];
} {
  const feedback: string[] = [];
  let score = 0;

  if (value.length >= 32) score += 30;
  else if (value.length >= 16) score += 20;
  else {
    score += 5;
    feedback.push("Secret should be at least 32 characters");
  }

  if (value.length >= 64) score += 20;

  const hasUpper = /[A-Z]/.test(value);
  const hasLower = /[a-z]/.test(value);
  const hasDigit = /[0-9]/.test(value);
  const hasSpecial = /[^A-Za-z0-9]/.test(value);

  const charTypes = [hasUpper, hasLower, hasDigit, hasSpecial].filter(Boolean).length;
  score += charTypes * 10;

  if (charTypes < 3) feedback.push("Use at least 3 character types (upper, lower, digit, special)");

  if (!hasSpecial) feedback.push("Add special characters for better entropy");

  const commonPatterns = [/^[a-z]+$/i, /^[0-9]+$/, /(.)\1{3,}/, /password/i, /secret/i];
  const hasWeakPattern = commonPatterns.some((p) => p.test(value));
  if (hasWeakPattern) {
    score -= 20;
    feedback.push("Avoid common patterns and repeated characters");
  }

  return { score: Math.max(0, Math.min(100, score)), feedback };
}

function maskSecret(value: string): string {
  if (!value || value.length < 8) return "****";
  return value.slice(0, 4) + "*".repeat(Math.min(value.length - 8, 20)) + value.slice(-4);
}
