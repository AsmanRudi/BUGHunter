// src/main/core/LicenseEngine.ts
import { db } from '../db/db';
import { activeSession } from '../ipc/authHandlers';

export class LicenseEngine {
  
  public static validateKeyLocally(key: string): { type: string, valid: boolean } {
    if (!key) return { type: 'FREE', valid: false };
    
    // Simulated offline prefix check
    const upperKey = key.trim().toUpperCase();
    if (upperKey.startsWith('PRO-') && upperKey.length >= 10) {
      return { type: 'PRO', valid: true };
    }
    if (upperKey.startsWith('ENT-') && upperKey.length >= 10) {
      return { type: 'ENTERPRISE', valid: true };
    }
    
    return { type: 'FREE', valid: false };
  }

  public static async getCurrentEntitlement(): Promise<{ type: string, reason: string }> {
    // 1. OWNER & ADMIN bypass license limits automatically
    if (activeSession && (activeSession.role === 'OWNER' || activeSession.role === 'ADMIN')) {
      return { 
        type: 'ENTERPRISE', 
        reason: 'User Role Bypass (Admin/Owner Auto-Enterprise)' 
      };
    }

    // 2. Check Database Settings for active license
    const settings = await db.userSettings.findFirst();
    if (!settings || !settings.licenseKey) {
      return { type: 'FREE', reason: 'No license key configured' };
    }

    // Check expiry
    if (settings.licenseExpiry && settings.licenseExpiry < new Date()) {
      return { type: 'FREE', reason: 'License expired' };
    }

    const check = this.validateKeyLocally(settings.licenseKey);
    if (!check.valid) {
      return { type: 'FREE', reason: 'Invalid license key format' };
    }

    return { type: check.type, reason: 'Valid local license' };
  }

  public static async canCreateProject(): Promise<boolean> {
    const entitlement = await this.getCurrentEntitlement();
    if (entitlement.type === 'PRO' || entitlement.type === 'ENTERPRISE') {
      return true; // No limits for paid/bypassed users
    }

    // FREE tier limit: max 2 projects
    const count = await db.project.count();
    return count < 2;
  }
}
