import { NextResponse } from "next/server";
import { getCurrentUser, COOKIE_NAME, COOKIE_OPTIONS } from "@/lib/auth";
import { validateCSRFToken } from "@/lib/security/csrf";
import { ROLE_PERMISSIONS, ROLE_HIERARCHY } from "@/types";
import type { Role, Permission } from "@/types";

export async function requireAuth(request: Request) {
  const user = await getCurrentUser(request);
  if (!user) {
    return null;
  }
  return user;
}

export async function requireAuthWithCSRF(request: Request) {
  const user = await getCurrentUser(request);
  if (!user) {
    return { user: null, error: NextResponse.json({ error: "Authentication required" }, { status: 401 }) };
  }

  if (["POST", "PUT", "DELETE", "PATCH"].includes(request.method)) {
    const csrfToken = request.headers.get("x-csrf-token");
    const csrfResult = await validateCSRFToken(request, csrfToken);
    if (!csrfResult.valid) {
      return { user, error: NextResponse.json({ error: `CSRF validation failed: ${csrfResult.error}` }, { status: 403 }) };
    }
  }

  return { user, error: null };
}

export async function requireAuthWithRole(request: Request, requiredRole: Role) {
  const user = await requireAuth(request);
  if (!user) {
    return { user: null, error: NextResponse.json({ error: "Authentication required" }, { status: 401 }) };
  }

  const userLevel = ROLE_HIERARCHY[user.role as Role] || 0;
  const requiredLevel = ROLE_HIERARCHY[requiredRole] || 0;

  if (userLevel < requiredLevel) {
    return { user, error: NextResponse.json({ error: "Insufficient permissions" }, { status: 403 }) };
  }

  return { user, error: null };
}

export async function requireAuthWithPermission(request: Request, permission: Permission) {
  const user = await requireAuth(request);
  if (!user) {
    return { user: null, error: NextResponse.json({ error: "Authentication required" }, { status: 401 }) };
  }

  const userPermissions = ROLE_PERMISSIONS[user.role as Role] || [];
  if (!userPermissions.includes(permission)) {
    return { user, error: NextResponse.json({ error: "Insufficient permissions" }, { status: 403 }) };
  }

  return { user, error: null };
}

export async function requireAuthWithCSRFAndRole(request: Request, requiredRole: Role) {
  const result = await requireAuthWithCSRF(request);
  if (result.error) return result;

  const userLevel = ROLE_HIERARCHY[result.user!.role as Role] || 0;
  const requiredLevel = ROLE_HIERARCHY[requiredRole] || 0;

  if (userLevel < requiredLevel) {
    return { user: result.user, error: NextResponse.json({ error: "Insufficient permissions" }, { status: 403 }) };
  }

  return result;
}

export async function requireAuthWithCSRFAndPermission(request: Request, permission: Permission) {
  const result = await requireAuthWithCSRF(request);
  if (result.error) return result;

  const userPermissions = ROLE_PERMISSIONS[result.user!.role as Role] || [];
  if (!userPermissions.includes(permission)) {
    return { user: result.user, error: NextResponse.json({ error: "Insufficient permissions" }, { status: 403 }) };
  }

  return result;
}

export function jsonResponse(data: Record<string, unknown>, status = 200) {
  return NextResponse.json(data, { status });
}

export function unauthorized() {
  return NextResponse.json({ error: "Authentication required" }, { status: 401 });
}

export function forbidden() {
  return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
}
