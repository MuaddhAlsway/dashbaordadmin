import { TOTP } from "otplib";

const totp = new TOTP();

export function generateTwoFactorSecret(email: string, issuer: string = "AdminDashboard") {
  const secret = totp.generateSecret();
  const uri = totp.keyuri(email, issuer, secret);
  return { secret, uri };
}

export async function generateQRCode(uri: string): Promise<string> {
  const QRCode = await import("qrcode");
  return QRCode.toDataURL(uri);
}

export function verifyTwoFactorCode(secret: string, code: string): boolean {
  return totp.verify({ token: code, secret });
}

export function generateBackupCodes(count: number = 8): string[] {
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    const code = `${randomHex(4)}-${randomHex(4)}`.toUpperCase();
    codes.push(code);
  }
  return codes;
}

function randomHex(bytes: number): string {
  const array = new Uint8Array(bytes);
  crypto.getRandomValues(array);
  return Array.from(array, (b) => b.toString(16).padStart(2, "0")).join("");
}
