import { ROLE_PERMISSIONS, ROLE_HIERARCHY, type Role, type Permission } from "@/types";

export function hasPermission(userRole: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[userRole]?.includes(permission) ?? false;
}

export function hasAnyPermission(userRole: Role, permissions: Permission[]): boolean {
  return permissions.some((p) => hasPermission(userRole, p));
}

export function hasAllPermissions(userRole: Role, permissions: Permission[]): boolean {
  return permissions.every((p) => hasPermission(userRole, p));
}

export function hasRoleHierarchy(userRole: Role, requiredRole: Role): boolean {
  return (ROLE_HIERARCHY[userRole] ?? 0) >= (ROLE_HIERARCHY[requiredRole] ?? 0);
}

export function canManageUser(managerRole: Role, targetRole: Role): boolean {
  if (managerRole === "SUPER_ADMIN") return true;
  return ROLE_HIERARCHY[managerRole] > ROLE_HIERARCHY[targetRole];
}
