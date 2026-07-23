export const config = {
  auth: {
    secret: process.env.NEXTAUTH_SECRET || "change-this-secret",
    jwtSecret: process.env.JWT_SECRET || "change-this-jwt",
    sessionMaxAge: parseInt(process.env.SESSION_MAX_AGE || "3600", 10),
  },
  security: {
    maxLoginAttempts: 5,
    lockoutDuration: 15 * 60 * 1000,
    passwordMinLength: 8,
    sessionRotationInterval: 30 * 60 * 1000,
    inactivityTimeout: 30 * 60 * 1000,
    csrfEnabled: true,
    turnstileEnabled: !!process.env.TURNSTILE_SECRET_KEY,
    encryptionEnabled: !!process.env.FIELD_ENCRYPTION_KEY,
    geoBlockingEnabled: !!(process.env.BLOCKED_COUNTRIES || process.env.ALLOWED_COUNTRIES),
    intrusionDetectionEnabled: true,
    wafEnabled: true,
  },
  rateLimit: {
    login: { max: 5, window: 15 * 60 * 1000 },
    api: { max: 100, window: 60 * 1000 },
    passwordReset: { max: 3, window: 60 * 60 * 1000 },
  },
  waf: {
    sqlInjectionBlock: true,
    xssBlock: true,
    pathTraversalBlock: true,
    commandInjectionBlock: true,
    scannerDetection: true,
    maxRequestBodySize: 1024 * 1024,
  },
  app: {
    name: "Admin Dashboard",
    url: process.env.NEXTAUTH_URL || "http://localhost:3000",
  },
} as const;
