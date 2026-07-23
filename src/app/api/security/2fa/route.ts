import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-helpers';
import { generateTOTPSecret, verifyTOTP } from '@/lib/security/totp';
import { generateBackupCodes, hashBackupCode, verifyBackupCode } from '@/lib/security/backup-codes';
import { db } from '@/db';
import { createAuditLog } from '@/lib/audit';

interface UserRecord {
  id: string;
  email: string;
  twoFactorEnabled: boolean;
  twoFactorSecret: string | null;
  backupCodes: string | null;
}

export async function POST(request: Request) {
  try {
    const user = await requireAuth(request);
    if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

    const body = await request.json();
    const { action, token, backupCode } = body;

    const rawUser = await db.user.findUnique({ where: { id: user.sub } });
    if (!rawUser) return NextResponse.json({ error: 'User not found' }, { status: 404 });
    const fullUser = rawUser as unknown as UserRecord;

    switch (action) {
      case 'enable': {
        if (fullUser.twoFactorEnabled) {
          return NextResponse.json({ error: '2FA already enabled' }, { status: 400 });
        }

        const { secret, otpauthUrl } = generateTOTPSecret(fullUser.email);

        const backupCodes = generateBackupCodes(10);
        const hashedCodes = backupCodes.map(c => hashBackupCode(c.code));

        await db.user.update({
          where: { id: user.sub },
          data: { twoFactorSecret: secret, backupCodes: JSON.stringify(hashedCodes) }
        });

        return NextResponse.json({
          success: true,
          secret,
          otpauthUrl,
          backupCodes: backupCodes.map(c => c.code),
          message: 'Scan the QR code and enter the verification code to enable 2FA'
        });
      }

      case 'verify': {
        if (!token) {
          return NextResponse.json({ error: 'Verification code required' }, { status: 400 });
        }

        if (!fullUser.twoFactorSecret) {
          return NextResponse.json({ error: '2FA setup not initiated' }, { status: 400 });
        }

        const isValid = verifyTOTP(token, fullUser.twoFactorSecret);
        if (!isValid) {
          return NextResponse.json({ error: 'Invalid verification code' }, { status: 400 });
        }

        await db.user.update({
          where: { id: user.sub },
          data: { twoFactorEnabled: true }
        });

        await createAuditLog({
          userId: user.sub,
          action: 'TWO_FA_ENABLE',
          resource: 'user',
          resourceId: user.sub,
          details: '2FA enabled via TOTP',
          status: 'SUCCESS'
        });

        return NextResponse.json({
          success: true,
          message: '2FA has been enabled successfully'
        });
      }

      case 'disable': {
        if (!fullUser.twoFactorEnabled) {
          return NextResponse.json({ error: '2FA not enabled' }, { status: 400 });
        }

        if (token) {
          const isValid = verifyTOTP(token, fullUser.twoFactorSecret || '');
          if (!isValid) {
            return NextResponse.json({ error: 'Invalid verification code' }, { status: 400 });
          }
        } else if (backupCode) {
          const hashedCodes: string[] = fullUser.backupCodes ? JSON.parse(fullUser.backupCodes) : [];
          const result = verifyBackupCode(backupCode, hashedCodes);
          if (!result.valid) {
            return NextResponse.json({ error: 'Invalid backup code' }, { status: 400 });
          }
          await db.user.update({
            where: { id: user.sub },
            data: { backupCodes: JSON.stringify(hashedCodes) }
          });
        } else {
          return NextResponse.json({ error: 'Verification code or backup code required' }, { status: 400 });
        }

        await db.user.update({
          where: { id: user.sub },
          data: { twoFactorEnabled: false, twoFactorSecret: null, backupCodes: null }
        });

        await createAuditLog({
          userId: user.sub,
          action: 'TWO_FA_DISABLE',
          resource: 'user',
          resourceId: user.sub,
          details: '2FA disabled',
          status: 'SUCCESS'
        });

        return NextResponse.json({
          success: true,
          message: '2FA has been disabled successfully'
        });
      }

      case 'regenerate-backup-codes': {
        if (!fullUser.twoFactorEnabled) {
          return NextResponse.json({ error: '2FA not enabled' }, { status: 400 });
        }

        const newBackupCodes = generateBackupCodes(10);
        const hashedCodes = newBackupCodes.map(c => hashBackupCode(c.code));

        await db.user.update({
          where: { id: user.sub },
          data: { backupCodes: JSON.stringify(hashedCodes) }
        });

        return NextResponse.json({
          success: true,
          backupCodes: newBackupCodes.map(c => c.code),
          message: 'New backup codes generated. Save them securely!'
        });
      }

      case 'verify-backup-code': {
        if (!backupCode) {
          return NextResponse.json({ error: 'Backup code required' }, { status: 400 });
        }

        const hashedCodes: string[] = fullUser.backupCodes ? JSON.parse(fullUser.backupCodes) : [];
        const result = verifyBackupCode(backupCode, hashedCodes);

        if (!result.valid) {
          return NextResponse.json({ error: 'Invalid backup code' }, { status: 400 });
        }

        await db.user.update({
          where: { id: user.sub },
          data: { backupCodes: JSON.stringify(hashedCodes) }
        });

        return NextResponse.json({
          success: true,
          remaining: result.remaining,
          message: `Backup code verified. ${result.remaining} codes remaining.`
        });
      }

      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }
  } catch (error) {
    console.error('2FA error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function GET(request: Request) {
  try {
    const user = await requireAuth(request);
    if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

    const rawUser = await db.user.findUnique({ where: { id: user.sub } });
    if (!rawUser) return NextResponse.json({ error: 'User not found' }, { status: 404 });
    const fullUser = rawUser as unknown as UserRecord;

    const backupCodesCount = fullUser.backupCodes ? JSON.parse(fullUser.backupCodes).length : 0;

    return NextResponse.json({
      twoFactorEnabled: fullUser.twoFactorEnabled,
      backupCodesRemaining: backupCodesCount,
      hasSecret: !!fullUser.twoFactorSecret
    });
  } catch (error) {
    console.error('2FA status error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
