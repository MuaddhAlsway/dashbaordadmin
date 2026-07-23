import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";

export function withAuth(handler: (req: Request, session: Record<string, unknown> | null) => Promise<NextResponse>) {
  return async (req: Request) => {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return handler(req, session as unknown as Record<string, unknown>);
  };
}

export function withPermission(permission: string) {
  return function (handler: (req: Request, session: Record<string, unknown>) => Promise<NextResponse>) {
    return async (req: Request) => {
      const session = await auth();
      if (!session?.user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const { hasPermission } = await import("@/lib/rbac");
      const role = (session.user as Record<string, unknown>).role as string;

      if (!hasPermission(role as "SUPER_ADMIN" | "ADMIN" | "MANAGER" | "EDITOR" | "SUPPORT", permission as "VIEW_DASHBOARD" | "MANAGE_USERS" | "MANAGE_PRODUCTS" | "MANAGE_ORDERS" | "MANAGE_SETTINGS" | "MANAGE_SECURITY" | "VIEW_AUDIT_LOGS")) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }

      return handler(req, session as unknown as Record<string, unknown>);
    };
  };
}
