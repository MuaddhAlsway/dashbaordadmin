const TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

interface TurnstileResponse {
  success: boolean;
  "error-codes"?: string[];
  challenge_ts?: string;
  hostname?: string;
  action?: string;
  cdata?: string;
}

export async function verifyTurnstileToken(
  token: string,
  ip?: string
): Promise<{ success: boolean; error?: string }> {
  const secretKey = process.env.TURNSTILE_SECRET_KEY;

  if (!secretKey) {
    console.error("[SECURITY] TURNSTILE_SECRET_KEY not configured");
    return { success: false, error: "CAPTCHA not configured" };
  }

  try {
    const formData = new URLSearchParams();
    formData.append("secret", secretKey);
    formData.append("response", token);
    if (ip) formData.append("remoteip", ip);

    const response = await fetch(TURNSTILE_VERIFY_URL, {
      method: "POST",
      body: formData,
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
    });

    const result: TurnstileResponse = await response.json();

    if (!result.success) {
      console.warn(
        `[SECURITY] Turnstile verification failed: ${result["error-codes"]?.join(", ")}`
      );
      return {
        success: false,
        error: result["error-codes"]?.join(", ") || "Verification failed",
      };
    }

    return { success: true };
  } catch (error) {
    console.error("[SECURITY] Turnstile verification error:", error);
    return { success: false, error: "Verification service unavailable" };
  }
}

export function getTurnstileWidgetHTML(sitekey: string): string {
  return `<div class="cf-turnstile" data-sitekey="${sitekey}" data-theme="auto" data-size="normal"></div>`;
}
