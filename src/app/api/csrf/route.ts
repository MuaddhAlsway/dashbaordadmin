import { NextResponse } from "next/server";
import { getCurrentUser, COOKIE_NAME, COOKIE_OPTIONS } from "@/lib/auth";
import { generateCSRFToken, CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from "@/lib/security/csrf";

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser(request);
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const token = await generateCSRFToken(request);
    const response = NextResponse.json({ csrfToken: token });
    response.headers.set("Set-Cookie", `${CSRF_COOKIE_NAME}=${encodeURIComponent(token)}; ${COOKIE_OPTIONS}; Max-Age=${60 * 60}`);
    return response;
  } catch {
    return NextResponse.json({ error: "Failed to generate CSRF token" }, { status: 500 });
  }
}
