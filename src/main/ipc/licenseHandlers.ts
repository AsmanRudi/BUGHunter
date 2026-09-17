// src/main/ipc/licenseHandlers.ts
import { ipcMain } from 'electron';
import { db } from '../db/db';
import { LicenseEngine } from '../core/LicenseEngine';
import { activeSession } from './authHandlers';

export function registerLicenseHandlers() {
  ipcMain.handle('get-license-status', async () => {
    try {
      const entitlement = await LicenseEngine.getCurrentEntitlement();
      const settings = await db.userSettings.findFirst();
      
      return {
        success: true,
        type: entitlement.type,
        reason: entitlement.reason,
        licenseKey: settings?.licenseKey || null,
        userRole: activeSession?.role || 'UNKNOWN'
      };
    } catch (e: any) {
      return { success: false, reason: e.message };
    }
  });

  ipcMain.handle('activate-license', async (_, key: string) => {
    try {
      const check = LicenseEngine.validateKeyLocally(key);
      if (!check.valid) {
        return { success: false, reason: 'Lisensi tidak valid. Format harus PRO-xxxxx atau ENT-xxxxx' };
      }

      let settings = await db.userSettings.findFirst();
      if (!settings) {
        settings = await db.userSettings.create({ data: {} });
      }

      // Expire in 1 year for mock simulation
      const expiry = new Date();
      expiry.setFullYear(expiry.getFullYear() + 1);

      await db.userSettings.update({
        where: { id: settings.id },
        data: {
          licenseKey: key,
          licenseType: check.type,
          licenseExpiry: expiry
        }
      });

      return { success: true, type: check.type };
    } catch (e: any) {
      return { success: false, reason: e.message };
    }
  });
  
  ipcMain.handle('check-project-limit', async () => {
    try {
      const allowed = await LicenseEngine.canCreateProject();
      return { success: true, allowed };
    } catch(e:any) {
      return { success: false, reason: e.message };
    }
  });
}
