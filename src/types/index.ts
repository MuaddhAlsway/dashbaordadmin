export type Role = "SUPER_ADMIN" | "ADMIN" | "MANAGER" | "EDITOR" | "SUPPORT";

export type Permission =
  | "VIEW_DASHBOARD"
  | "MANAGE_USERS"
  | "MANAGE_PRODUCTS"
  | "MANAGE_ORDERS"
  | "MANAGE_SETTINGS"
  | "MANAGE_SECURITY"
  | "VIEW_AUDIT_LOGS";

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  SUPER_ADMIN: [
    "VIEW_DASHBOARD",
    "MANAGE_USERS",
    "MANAGE_PRODUCTS",
    "MANAGE_ORDERS",
    "MANAGE_SETTINGS",
    "MANAGE_SECURITY",
    "VIEW_AUDIT_LOGS",
  ],
  ADMIN: [
    "VIEW_DASHBOARD",
    "MANAGE_USERS",
    "MANAGE_PRODUCTS",
    "MANAGE_ORDERS",
    "MANAGE_SETTINGS",
    "VIEW_AUDIT_LOGS",
  ],
  MANAGER: [
    "VIEW_DASHBOARD",
    "MANAGE_PRODUCTS",
    "MANAGE_ORDERS",
    "VIEW_AUDIT_LOGS",
  ],
  EDITOR: ["VIEW_DASHBOARD", "MANAGE_PRODUCTS"],
  SUPPORT: ["VIEW_DASHBOARD", "VIEW_AUDIT_LOGS"],
};

export const ROLE_HIERARCHY: Record<Role, number> = {
  SUPER_ADMIN: 5,
  ADMIN: 4,
  MANAGER: 3,
  EDITOR: 2,
  SUPPORT: 1,
};

export const AUDIT_ACTIONS = {
  LOGIN: "LOGIN",
  LOGOUT: "LOGOUT",
  FAILED_LOGIN: "FAILED_LOGIN",
  PASSWORD_CHANGE: "PASSWORD_CHANGE",
  ROLE_CHANGE: "ROLE_CHANGE",
  USER_CREATE: "USER_CREATE",
  USER_UPDATE: "USER_UPDATE",
  USER_DELETE: "USER_DELETE",
  SETTINGS_UPDATE: "SETTINGS_UPDATE",
  TWO_FA_ENABLE: "TWO_FA_ENABLE",
  TWO_FA_DISABLE: "TWO_FA_DISABLE",
  SESSION_REVOKE: "SESSION_REVOKE",
} as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[keyof typeof AUDIT_ACTIONS];

export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  role: Role;
  avatar: string | null;
  twoFactorEnabled: boolean;
}

export interface DashboardStats {
  totalUsers: number;
  activeSessions: number;
  failedLoginsToday: number;
  securityAlerts: number;
  auditEventsToday: number;
  systemStatus: "operational" | "degraded" | "down";
}

export interface SecurityScore {
  score: number;
  factors: {
    twoFactorEnabled: boolean;
    strongPassword: boolean;
    recentPasswordChange: boolean;
    activeSessions: number;
    failedAttempts: number;
  };
}
