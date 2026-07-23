import * as otplib from 'otplib';

export interface TOTPSecret {
  secret: string;
  otpauthUrl: string;
}

export function generateTOTPSecret(email: string, issuer: string = 'Admin Dashboard'): TOTPSecret {
  const secret = otplib.generateSecret();
  const otpauthUrl = otplib.generateURI({ issuer, accountName: email, secret });
  return { secret, otpauthUrl };
}

export function verifyTOTP(token: string, secret: string): boolean {
  try {
    const result = otplib.verify({ token, secret });
    return result;
  } catch {
    return false;
  }
}

export function generateTOTPQRCode(otpauthUrl: string): string {
  return otpauthUrl;
}
