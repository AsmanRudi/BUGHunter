import { ipcMain } from 'electron';
import { db } from '../db/db';
import { CryptoEngine } from '../core/CryptoEngine';

export function registerSettingsHandlers() {
  ipcMain.handle('get-settings', async () => {
    let settings = await db.userSettings.findFirst();
    if (!settings) {
      settings = await db.userSettings.create({ data: {} });
    }
    
    // Decrypt sensitive data before sending to frontend
    let decryptedToken = '';
    if (settings.sensitiveData) {
       decryptedToken = CryptoEngine.decrypt(settings.sensitiveData) || '';
    }
    
    let decryptedAiKey = '';
    if (settings.openAiApiKey) {
       decryptedAiKey = CryptoEngine.decrypt(settings.openAiApiKey) || '';
    }

    return {
      ...settings,
      sensitiveData: decryptedToken,
      openAiApiKey: decryptedAiKey
    };
  });

  ipcMain.handle('save-settings', async (_, data: { theme?: string; globalScanDelay?: number; sensitiveData?: string; openAiApiKey?: string; reportTitle?: string; reportLogo?: string }) => {
    let settings = await db.userSettings.findFirst();
    if (!settings) {
      settings = await db.userSettings.create({ data: {} });
    }

    const updateData: any = {};
    if (data.theme !== undefined) updateData.theme = data.theme;
    if (data.globalScanDelay !== undefined) updateData.globalScanDelay = data.globalScanDelay;
    if (data.reportTitle !== undefined) updateData.reportTitle = data.reportTitle;
    if (data.reportLogo !== undefined) updateData.reportLogo = data.reportLogo;
    
    if (data.sensitiveData !== undefined) {
      if (data.sensitiveData === '') {
        updateData.sensitiveData = null;
      } else {
        updateData.sensitiveData = CryptoEngine.encrypt(data.sensitiveData);
      }
    }
    
    if (data.openAiApiKey !== undefined) {
      if (data.openAiApiKey === '') {
        updateData.openAiApiKey = null;
      } else {
        updateData.openAiApiKey = CryptoEngine.encrypt(data.openAiApiKey);
      }
    }

    const updated = await db.userSettings.update({
      where: { id: settings.id },
      data: updateData
    });

    return updated;
  });
}
