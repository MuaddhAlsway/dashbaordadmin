import { db } from "@/db";

export interface DeviceFingerprint {
  userAgent: string;
  browser: string;
  os: string;
  deviceType: string;
  screenResolution: string;
  timezone: string;
  language: string;
  platform: string;
  hardwareConcurrency: number | null;
  deviceMemory: number | null;
  maxTouchPoints: number;
  webglRenderer: string | null;
  webglVendor: string | null;
  canvasHash: string | null;
  audioHash: string | null;
  fingerprint: string;
}

export interface DeviceRecord {
  id: string;
  userId: string;
  fingerprint: string;
  browser: string;
  os: string;
  deviceType: string;
  userAgent: string;
  lastSeenAt: Date;
  isActive: boolean;
  createdAt: Date;
}

function parseUserAgent(userAgent: string): { browser: string; os: string; deviceType: string } {
  let browser = "Unknown";
  if (userAgent.includes("Chrome") && !userAgent.includes("Edg")) browser = "Chrome";
  else if (userAgent.includes("Edg")) browser = "Edge";
  else if (userAgent.includes("Firefox")) browser = "Firefox";
  else if (userAgent.includes("Safari") && !userAgent.includes("Chrome")) browser = "Safari";
  else if (userAgent.includes("Opera") || userAgent.includes("OPR")) browser = "Opera";

  let os = "Unknown";
  if (userAgent.includes("Windows")) os = "Windows";
  else if (userAgent.includes("Mac OS X")) os = "macOS";
  else if (userAgent.includes("Linux")) os = "Linux";
  else if (userAgent.includes("Android")) os = "Android";
  else if (userAgent.includes("iPhone") || userAgent.includes("iPad")) os = "iOS";

  let deviceType = "desktop";
  if (userAgent.includes("Mobile") || userAgent.includes("Android")) deviceType = "mobile";
  else if (userAgent.includes("iPad")) deviceType = "tablet";

  return { browser, os, deviceType };
}

function simpleHash(input: string): string {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    const char = input.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash |= 0;
  }
  return Math.abs(hash).toString(36).padStart(12, "0");
}

export async function createDeviceFingerprint(
  userId: string,
  request: Request,
  clientData?: {
    screenResolution?: string;
    timezone?: string;
    language?: string;
    platform?: string;
    hardwareConcurrency?: number;
    deviceMemory?: number;
    maxTouchPoints?: number;
    webglRenderer?: string;
    webglVendor?: string;
    canvasHash?: string;
    audioHash?: string;
  }
): Promise<DeviceFingerprint> {
  const userAgent = request.headers.get("user-agent") || "unknown";
  const { browser, os, deviceType } = parseUserAgent(userAgent);

  const fingerprintData = [
    userAgent,
    clientData?.screenResolution || "",
    clientData?.timezone || "",
    clientData?.language || "",
    clientData?.platform || "",
    clientData?.hardwareConcurrency?.toString() || "",
    clientData?.deviceMemory?.toString() || "",
    clientData?.maxTouchPoints?.toString() || "",
    clientData?.webglRenderer || "",
    clientData?.webglVendor || "",
    clientData?.canvasHash || "",
    clientData?.audioHash || "",
  ].join("|");

  const fingerprint = simpleHash(fingerprintData);

  const existing = await db.queryOne(
    "SELECT * FROM devices WHERE userId = ? AND fingerprint = ?",
    [userId, fingerprint]
  );

  if (existing) {
    await db.query(
      "UPDATE devices SET lastSeenAt = ?, isActive = 1 WHERE id = ?",
      [new Date().toISOString(), existing.id]
    );
  } else {
    await db.query(
      `INSERT INTO devices (id, userId, fingerprint, browser, os, deviceType, userAgent, lastSeenAt, isActive, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      [
        `device-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        userId,
        fingerprint,
        browser,
        os,
        deviceType,
        userAgent,
        new Date().toISOString(),
        new Date().toISOString(),
      ]
    );
  }

  return {
    userAgent,
    browser,
    os,
    deviceType,
    screenResolution: clientData?.screenResolution || "",
    timezone: clientData?.timezone || "",
    language: clientData?.language || "",
    platform: clientData?.platform || "",
    hardwareConcurrency: clientData?.hardwareConcurrency ?? null,
    deviceMemory: clientData?.deviceMemory ?? null,
    maxTouchPoints: clientData?.maxTouchPoints ?? 0,
    webglRenderer: clientData?.webglRenderer || null,
    webglVendor: clientData?.webglVendor || null,
    canvasHash: clientData?.canvasHash || null,
    audioHash: clientData?.audioHash || null,
    fingerprint,
  };
}

export async function getUserDevices(userId: string): Promise<DeviceRecord[]> {
  const devices = await db.queryMany(
    "SELECT * FROM devices WHERE userId = ? ORDER BY lastSeenAt DESC",
    [userId]
  );

  return devices.map(d => ({
    id: d.id,
    userId: d.userId,
    fingerprint: d.fingerprint,
    browser: d.browser,
    os: d.os,
    deviceType: d.deviceType,
    userAgent: d.userAgent,
    lastSeenAt: new Date(d.lastSeenAt),
    isActive: d.isActive,
    createdAt: new Date(d.createdAt),
  }));
}

export async function revokeDevice(deviceId: string, userId: string): Promise<boolean> {
  const device = await db.queryOne(
    "SELECT * FROM devices WHERE id = ? AND userId = ?",
    [deviceId, userId]
  );

  if (!device) return false;

  await db.query(
    "UPDATE devices SET isActive = 0 WHERE id = ?",
    [deviceId]
  );

  return true;
}

export async function revokeAllDevices(userId: string, exceptDeviceId?: string): Promise<number> {
  if (exceptDeviceId) {
    await db.query(
      "UPDATE devices SET isActive = 0 WHERE userId = ? AND id != ?",
      [userId, exceptDeviceId]
    );
  } else {
    await db.query(
      "UPDATE devices SET isActive = 0 WHERE userId = ?",
      [userId]
    );
  }
  return 0;
}

export function getDeviceFingerprintFields(): string[] {
  return [
    "userAgent",
    "screenResolution",
    "timezone",
    "language",
    "platform",
    "hardwareConcurrency",
    "deviceMemory",
    "maxTouchPoints",
    "webglRenderer",
    "webglVendor",
    "canvasHash",
    "audioHash",
  ];
}
