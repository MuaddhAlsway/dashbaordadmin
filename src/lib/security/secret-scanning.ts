import { logAuditEvent } from "./audit";

export interface SecretPattern {
  name: string;
  pattern: RegExp;
  severity: "low" | "medium" | "high" | "critical";
  description: string;
}

const SECRET_PATTERNS: SecretPattern[] = [
  { name: "AWS Access Key", pattern: /AKIA[0-9A-Z]{16}/g, severity: "critical", description: "AWS Access Key ID detected" },
  { name: "AWS Secret Key", pattern: /aws[_\-]?secret[_\-]?access[_\-]?key\s*[=:]\s*['"]?([A-Za-z0-9/+=]{40})/gi, severity: "critical", description: "AWS Secret Access Key detected" },
  { name: "GitHub Token", pattern: /ghp_[A-Za-z0-9]{36}/g, severity: "critical", description: "GitHub Personal Access Token detected" },
  { name: "GitHub OAuth", pattern: /gho_[A-Za-z0-9]{36}/g, severity: "critical", description: "GitHub OAuth Token detected" },
  { name: "GitLab Token", pattern: /glpat-[A-Za-z0-9\-_]{20,}/g, severity: "critical", description: "GitLab Personal Access Token detected" },
  { name: "Slack Token", pattern: /xox[bpors]-[A-Za-z0-9\-]{10,}/g, severity: "critical", description: "Slack Token detected" },
  { name: "Google API Key", pattern: /AIza[0-9A-Za-z\-_]{35}/g, severity: "high", description: "Google API Key detected" },
  { name: "Google OAuth", pattern: /ya29\.[0-9A-Za-z\-_]+/g, severity: "high", description: "Google OAuth Token detected" },
  { name: "Heroku API Key", pattern: /heroku[_\-]?api[_\-]?key\s*[=:]\s*['"]?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/gi, severity: "high", description: "Heroku API Key detected" },
  { name: "Stripe Key", pattern: /sk_live_[0-9a-zA-Z]{24,}/g, severity: "critical", description: "Stripe Secret Key detected" },
  { name: "Stripe Publishable", pattern: /pk_live_[0-9a-zA-Z]{24,}/g, severity: "medium", description: "Stripe Publishable Key detected" },
  { name: "Twilio API Key", pattern: /SK[0-9a-fA-F]{32}/g, severity: "high", description: "Twilio API Key detected" },
  { name: "SendGrid Key", pattern: /SG\.[A-Za-z0-9\-_]{22}\.[A-Za-z0-9\-_]{43}/g, severity: "high", description: "SendGrid API Key detected" },
  { name: "Private Key", pattern: /-----BEGIN (RSA |EC |DSA )?PRIVATE KEY-----/g, severity: "critical", description: "Private key detected" },
  { name: "JWT Token", pattern: /eyJ[A-Za-z0-9\-_]+\.eyJ[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_.+/=]*/g, severity: "high", description: "JWT token detected" },
  { name: "Password in Code", pattern: /(password|passwd|pwd)\s*[=:]\s*['"]([^'"]{8,})['"]/gi, severity: "high", description: "Hardcoded password detected" },
  { name: "Connection String", pattern: /(mongodb|postgres|mysql|redis|amqp):\/\/[^\s'"]+/gi, severity: "critical", description: "Database connection string detected" },
  { name: "TURSO Database URL", pattern: /libsql:\/\/[^\s'"]+/g, severity: "critical", description: "Turso database URL detected" },
];

export interface ScanResult {
  file: string;
  findings: Finding[];
  scannedAt: Date;
}

export interface Finding {
  pattern: string;
  severity: string;
  description: string;
  line: number;
  column: number;
  matchedText: string;
  suggestion: string;
}

export function scanContent(content: string, filename: string = "unknown"): ScanResult {
  const findings: Finding[] = [];
  const lines = content.split("\n");

  for (let lineNum = 0; lineNum < lines.length; lineNum++) {
    const line = lines[lineNum];

    for (const secret of SECRET_PATTERNS) {
      let match;
      secret.pattern.lastIndex = 0;

      while ((match = secret.pattern.exec(line)) !== null) {
        findings.push({
          pattern: secret.name,
          severity: secret.severity,
          description: secret.description,
          line: lineNum + 1,
          column: match.index,
          matchedText: maskSecret(match[0]),
          suggestion: getSuggestion(secret.name),
        });
      }
    }
  }

  return {
    file: filename,
    findings,
    scannedAt: new Date(),
  };
}

export async function scanForSecrets(
  files: Array<{ name: string; content: string }>,
  userId: string
): Promise<{
  totalFiles: number;
  filesWithSecrets: number;
  totalFindings: number;
  findings: ScanResult[];
  blocked: boolean;
}> {
  const results: ScanResult[] = [];
  let totalFindings = 0;

  for (const file of files) {
    const result = scanContent(file.content, file.name);
    results.push(result);
    totalFindings += result.findings.length;
  }

  const filesWithSecrets = results.filter(r => r.findings.length > 0).length;
  const hasCritical = results.some(r => r.findings.some(f => f.severity === "critical"));

  if (hasCritical) {
    await logAuditEvent({
      userId,
      action: "EXPORT_DATA",
      resource: "secret-scan",
      details: {
        totalFiles: files.length,
        filesWithSecrets,
        totalFindings,
        blocked: true,
      },
    });
  }

  return {
    totalFiles: files.length,
    filesWithSecrets,
    totalFindings,
    findings: results,
    blocked: hasCritical,
  };
}

function maskSecret(text: string): string {
  if (text.length <= 8) return "*".repeat(text.length);
  return text.substring(0, 4) + "*".repeat(text.length - 8) + text.substring(text.length - 4);
}

function getSuggestion(patternName: string): string {
  const suggestions: Record<string, string> = {
    "AWS Access Key": "Store in AWS Secrets Manager or environment variables",
    "AWS Secret Key": "Store in AWS Secrets Manager or environment variables",
    "GitHub Token": "Use GitHub Actions secrets or environment variables",
    "GitHub OAuth": "Use GitHub Actions secrets or environment variables",
    "GitLab Token": "Use CI/CD variables or environment variables",
    "Slack Token": "Use environment variables, never commit tokens",
    "Google API Key": "Use Google Cloud Secret Manager or environment variables",
    "Google OAuth": "Use Google Cloud Secret Manager or environment variables",
    "Heroku API Key": "Use Heroku config vars or environment variables",
    "Stripe Key": "Use Stripe Dashboard > Developers > API Keys",
    "Stripe Publishable": "Use environment variables",
    "Twilio API Key": "Use Twilio Console or environment variables",
    "SendGrid Key": "Use SendGrid Settings > API Keys",
    "Private Key": "Never commit private keys. Use environment variables or secret managers",
    "JWT Token": "Do not hardcode JWT tokens. Generate them dynamically",
    "Password in Code": "Use environment variables or secret managers for passwords",
    "Connection String": "Use environment variables for connection strings",
    "TURSO Database URL": "Use environment variables for database URLs",
  };
  return suggestions[patternName] || "Move to environment variables";
}

export function getSecretScanPatterns(): SecretPattern[] {
  return SECRET_PATTERNS.map(p => ({
    ...p,
    pattern: new RegExp(p.pattern.source, p.pattern.flags),
  }));
}
