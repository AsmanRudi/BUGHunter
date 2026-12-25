// src/main/ipc/licenseHandlers.ts
import { ipcMain } from 'electron';
import { db } from '../db/db';
import { LicenseEngine } from '../core/LicenseEngine';
import { verifyLicense } from '../core/licenseKey';
import { getMachineId } from '../core/machineId';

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
        machineId: getMachineId()
      };
    } catch (e: any) {
      return { success: false, reason: e.message };
    }
  });

  ipcMain.handle('activate-license', async (_, key: string) => {
    try {
      const license = verifyLicense(key, getMachineId());
      if (!license) {
        return { success: false, reason: 'Lisensi tidak valid, sudah kedaluwarsa, atau dibuat untuk komputer lain.' };
      }

      let settings = await db.userSettings.findFirst();
      if (!settings) {
        settings = await db.userSettings.create({ data: {} });
      }

      await db.userSettings.update({
        where: { id: settings.id },
        data: {
          licenseKey: key.trim(),
          licenseType: license.type,
          licenseExpiry: new Date(license.expires)
        }
      });

      return { success: true, type: license.type };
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
