import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/api-helpers";
import { getSecretStatus, generateNewSecret, rotateSecret, getSecretStrength } from "@/lib/security/secret-management";

export async function GET(request: Request) {
  try {
    const user = await requireAuth(request);
    if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

    if (user.role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
    }

    const status = getSecretStatus();
    return NextResponse.json(status);
  } catch {
    return NextResponse.json({ error: "Failed to fetch secret status" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireAuth(request);
    if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

    if (user.role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
    }

    const body = await request.json();
    const { action, secretName, secretValue } = body;

    if (action === "generate") {
      const length = body.length || 64;
      const newSecret = generateNewSecret(length);
      const strength = getSecretStrength(newSecret);
      return NextResponse.json({ secret: newSecret, strength });
    }

    if (action === "rotate") {
      if (!secretName || !secretValue) {
        return NextResponse.json({ error: "secretName and secretValue required" }, { status: 400 });
      }
      const result = rotateSecret(secretName, secretValue);
      return NextResponse.json(result);
    }

    if (action === "check-strength") {
      if (!secretValue) {
        return NextResponse.json({ error: "secretValue required" }, { status: 400 });
      }
      const strength = getSecretStrength(secretValue);
      return NextResponse.json(strength);
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Failed to process request" }, { status: 500 });
  }
}
