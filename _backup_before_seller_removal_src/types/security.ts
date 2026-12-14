import type { User } from './user';

/** Account summary returned with the 2FA status. */
export type TwoFactorAccount = Pick<User, 'name' | 'email' | 'role' | 'storeName'>;

/** GET /api/v1/user/2fa/status */
export interface TwoFactorStatusResponse {
  success: boolean;
  message?: string;
  data: {
    twoFactorEnabled: boolean;
    remainingBackupCodes?: number;
    user: TwoFactorAccount;
  };
}

/** POST /api/v1/user/2fa/setup */
export interface TwoFactorSetupResponse {
  success: boolean;
  message?: string;
  data: {
    /** Data URL of the QR code image. */
    qrCode: string;
    manualEntryKey: string;
  };
}

/** POST /api/v1/user/2fa/verify-setup and /regenerate-backup-codes */
export interface TwoFactorBackupCodesResponse {
  success: boolean;
  message?: string;
  data: {
    backupCodes?: string[];
  };
}

/** POST /api/v1/user/2fa/disable */
export interface TwoFactorDisableResponse {
  success: boolean;
  message?: string;
}
