import { NextResponse } from "next/server";
import { loginHandler, getCurrentUser, logoutHandler, COOKIE_NAME, COOKIE_OPTIONS } from "@/lib/auth";
import { loginSchema } from "@/lib/validations";
import { generateCSRFToken, CSRF_COOKIE_NAME } from "@/lib/security/csrf";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { action } = body;

    if (action === "login") {
      const parsed = loginSchema.safeParse({ email: body.email, password: body.password });
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
      }

      const { email, password } = parsed.data;
      const ip = request.headers.get("cf-connecting-ip") ||
        request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
      const userAgent = request.headers.get("user-agent") || "unknown";

      const result = await loginHandler({ email, password, ip, userAgent, twoFactorToken: body.twoFactorToken });

      if (!result.success) {
        if (result.requiresTwoFactor && result.partialToken) {
          return NextResponse.json({
            success: false,
            requiresTwoFactor: true,
            partialToken: result.partialToken,
            message: "Please enter your 2FA code",
          });
        }
        return NextResponse.json({ error: result.error }, { status: 401 });
      }

      const csrfToken = await generateCSRFToken(request);

      const response = NextResponse.json({ user: result.user, csrfToken });
      response.headers.append("Set-Cookie", `${COOKIE_NAME}=${result.token}; ${COOKIE_OPTIONS}; Max-Age=${24 * 60 * 60}`);
      response.headers.append("Set-Cookie", `${CSRF_COOKIE_NAME}=${encodeURIComponent(csrfToken)}; ${COOKIE_OPTIONS}; Max-Age=${60 * 60}`);
      return response;
    }

    if (action === "logout") {
      const user = await getCurrentUser(request);
      if (user) {
        await logoutHandler(user.sub);
      }

      const response = NextResponse.json({ message: "Logged out" });
      response.headers.append("Set-Cookie", `${COOKIE_NAME}=; ${COOKIE_OPTIONS}; Max-Age=0`);
      response.headers.append("Set-Cookie", `${CSRF_COOKIE_NAME}=; ${COOKIE_OPTIONS}; Max-Age=0`);
      return response;
    }

    if (action === "session") {
      const user = await getCurrentUser(request);
      if (!user) {
        return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
      }

      const csrfToken = await generateCSRFToken(request);

      const response = NextResponse.json({
        user: {
          id: user.sub,
          email: user.email,
          name: user.name,
          role: user.role,
          avatar: user.avatar,
          twoFactorEnabled: user.twoFactorEnabled,
        },
        csrfToken,
      });
      response.headers.append("Set-Cookie", `${CSRF_COOKIE_NAME}=${encodeURIComponent(csrfToken)}; ${COOKIE_OPTIONS}; Max-Age=${60 * 60}`);
      return response;
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser(request);
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const csrfToken = await generateCSRFToken(request);

    const response = NextResponse.json({
      user: {
        id: user.sub,
        email: user.email,
        name: user.name,
        role: user.role,
        avatar: user.avatar,
        twoFactorEnabled: user.twoFactorEnabled,
      },
      csrfToken,
    });
    response.headers.append("Set-Cookie", `${CSRF_COOKIE_NAME}=${encodeURIComponent(csrfToken)}; ${COOKIE_OPTIONS}; Max-Age=${60 * 60}`);
    return response;
  } catch {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
