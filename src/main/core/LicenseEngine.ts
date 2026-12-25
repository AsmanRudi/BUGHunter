// src/main/core/LicenseEngine.ts
import { db } from '../db/db';
import { verifyLicense } from './licenseKey';
import { getMachineId } from './machineId';

export class LicenseEngine {
  
  public static async getCurrentEntitlement(): Promise<{ type: string, reason: string }> {
    const settings = await db.userSettings.findFirst();
    if (!settings?.licenseKey) {
      return { type: 'FREE', reason: 'No license key configured' };
    }

    // Type and expiry come from the signed key, never from the editable database columns.
    const license = verifyLicense(settings.licenseKey, getMachineId());
    if (!license) {
      return { type: 'FREE', reason: 'Lisensi tidak valid, kedaluwarsa, atau untuk komputer lain' };
    }

    return { type: license.type, reason: `Atas nama ${license.name}, berlaku sampai ${license.expires.slice(0, 10)}` };
  }

  public static async canCreateProject(): Promise<boolean> {
    const entitlement = await this.getCurrentEntitlement();
    if (entitlement.type === 'PRO' || entitlement.type === 'ENTERPRISE') {
      return true; // No limits for paid users
    }

    // FREE tier limit: max 2 projects
    const count = await db.project.count();
    return count < 2;
  }
}
