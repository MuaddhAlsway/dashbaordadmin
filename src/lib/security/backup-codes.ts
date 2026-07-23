import crypto from 'crypto';

export interface BackupCode {
  code: string;
  used: boolean;
  usedAt?: string;
}

export function generateBackupCodes(count: number = 10): BackupCode[] {
  const codes: BackupCode[] = [];
  for (let i = 0; i < count; i++) {
    const code = crypto.randomBytes(4).toString('hex').toUpperCase();
    codes.push({ code, used: false });
  }
  return codes;
}

export function hashBackupCode(code: string): string {
  return crypto.createHash('sha256').update(code).digest('hex');
}

export function verifyBackupCode(code: string, hashedCodes: string[]): { valid: boolean; remaining: number } {
  const hashed = hashBackupCode(code.toUpperCase());
  const index = hashedCodes.indexOf(hashed);

  if (index === -1) {
    return { valid: false, remaining: hashedCodes.length };
  }

  hashedCodes.splice(index, 1);

  return { valid: true, remaining: hashedCodes.length };
}
