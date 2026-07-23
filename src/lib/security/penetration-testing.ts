export interface PentestCheckpoint {
  id: string;
  category: string;
  test: string;
  status: "pass" | "fail" | "pending" | "na";
  notes: string;
  lastTested: Date | null;
  nextTestDue: Date | null;
}

export interface PentestReport {
  timestamp: Date;
  overallScore: number;
  categories: PentestCategory[];
  recommendations: string[];
  complianceStatus: ComplianceStatus;
}

export interface PentestCategory {
  name: string;
  score: number;
  checks: PentestCheckpoint[];
}

export interface ComplianceStatus {
  owasp: boolean;
  pciDss: boolean;
  gdpr: boolean;
  soc2: boolean;
  iso27001: boolean;
}

const DEFAULT_CHECKS: PentestCheckpoint[] = [
  { id: "auth-001", category: "Authentication", test: "SQL Injection in login", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "auth-002", category: "Authentication", test: "Brute force protection", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "auth-003", category: "Authentication", test: "Password complexity enforcement", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "auth-004", category: "Authentication", test: "Session fixation", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "auth-005", category: "Authentication", test: "JWT token validation", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "auth-006", category: "Authentication", test: "CSRF protection", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "auth-007", category: "Authentication", test: "Rate limiting", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "auth-008", category: "Authentication", test: "Account lockout", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "auth-009", category: "Authentication", test: "Password reset flow", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "auth-010", category: "Authentication", test: "MFA bypass", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "authz-001", category: "Authorization", test: "Horizontal privilege escalation", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "authz-002", category: "Authorization", test: "Vertical privilege escalation", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "authz-003", category: "Authorization", test: "IDOR vulnerability", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "authz-004", category: "Authorization", test: "Role-based access control", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "authz-005", category: "Authorization", test: "API endpoint authorization", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "xss-001", category: "Cross-Site Scripting", test: "Reflected XSS", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "xss-002", category: "Cross-Site Scripting", test: "Stored XSS", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "xss-003", category: "Cross-Site Scripting", test: "DOM-based XSS", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "xss-004", category: "Cross-Site Scripting", test: "CSP header configuration", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "xss-005", category: "Cross-Site Scripting", test: "Input sanitization", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "inj-001", category: "Injection", test: "SQL Injection", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "inj-002", category: "Injection", test: "NoSQL Injection", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "inj-003", category: "Injection", test: "Command Injection", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "inj-004", category: "Injection", test: "LDAP Injection", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "inj-005", category: "Injection", test: "Template Injection", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "data-001", category: "Data Security", test: "Encryption at rest", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "data-002", category: "Data Security", test: "Encryption in transit", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "data-003", category: "Data Security", test: "Sensitive data exposure", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "data-004", category: "Data Security", test: "Data backup integrity", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "data-005", category: "Data Security", test: "Data retention policy", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "infra-001", category: "Infrastructure", test: "DDoS protection", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "infra-002", category: "Infrastructure", test: "Network segmentation", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "infra-003", category: "Infrastructure", test: "Service isolation", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "infra-004", category: "Infrastructure", test: "Cloudflare WAF rules", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "infra-005", category: "Infrastructure", test: "Worker isolation", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "api-001", category: "API Security", test: "Input validation", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "api-002", category: "API Security", test: "Output encoding", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "api-003", category: "API Security", test: "API key management", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "api-004", category: "API Security", test: "Request size limits", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "api-005", category: "API Security", test: "CORS configuration", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "log-001", category: "Logging & Monitoring", test: "Audit log integrity", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "log-002", category: "Logging & Monitoring", test: "Security alerting", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "log-003", category: "Logging & Monitoring", test: "Incident response plan", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "log-004", category: "Logging & Monitoring", test: "Log retention", status: "pending", notes: "", lastTested: null, nextTestDue: null },
  { id: "log-005", category: "Logging & Monitoring", test: "Anomaly detection", status: "pending", notes: "", lastTested: null, nextTestDue: null },
];

export function getPentestChecklist(): PentestCheckpoint[] {
  return DEFAULT_CHECKS;
}

export async function generatePentestReport(): Promise<PentestReport> {
  const checks = DEFAULT_CHECKS;
  const categories = new Map<string, PentestCheckpoint[]>();

  for (const check of checks) {
    const existing = categories.get(check.category) || [];
    existing.push(check);
    categories.set(check.category, existing);
  }

  const categoryResults: PentestCategory[] = [];
  let totalChecks = 0;
  let passedChecks = 0;

  for (const [name, catChecks] of categories) {
    const passed = catChecks.filter(c => c.status === "pass").length;
    const score = Math.round((passed / catChecks.length) * 100);
    categoryResults.push({ name, score, checks: catChecks });
    totalChecks += catChecks.length;
    passedChecks += passed;
  }

  const overallScore = totalChecks > 0 ? Math.round((passedChecks / totalChecks) * 100) : 0;

  return {
    timestamp: new Date(),
    overallScore,
    categories: categoryResults,
    recommendations: [
      "Enable 2FA for all admin accounts",
      "Implement Content Security Policy headers",
      "Regular dependency updates",
      "Enable audit log integrity verification",
      "Implement automated backup verification",
      "Configure WAF rules for API endpoints",
      "Enable rate limiting on all public endpoints",
      "Implement IP reputation checking",
      "Regular penetration testing schedule",
      "Security awareness training for team",
    ],
    complianceStatus: {
      owasp: overallScore >= 80,
      pciDss: overallScore >= 90,
      gdpr: overallScore >= 75,
      soc2: overallScore >= 85,
      iso27001: overallScore >= 80,
    },
  };
}
