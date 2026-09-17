// src/main/ipc/aiHandlers.ts
import { ipcMain } from 'electron';
import { db } from '../db/db';
import { AiAnalyzer } from '../core/AiAnalyzer';
import { CryptoEngine } from '../core/CryptoEngine';

export function registerAiHandlers() {
  ipcMain.handle('analyze-finding', async (_, findingId: string) => {
    try {
      const settings = await db.userSettings.findFirst();
      if (!settings || !settings.openAiApiKey) {
        return { success: false, reason: 'Kunci API OpenAI belum dikonfigurasi di Pengaturan.' };
      }

      const finding = await db.finding.findUnique({
        where: { id: findingId },
        include: { target: true }
      });

      if (!finding) {
        return { success: false, reason: 'Temuan tidak ditemukan.' };
      }

      const decryptedKey = CryptoEngine.decrypt(settings.openAiApiKey);
      if (!decryptedKey) {
        return { success: false, reason: 'Gagal mendekripsi Kunci API OpenAI.' };
      }

      const analyzer = new AiAnalyzer(decryptedKey);
      const analysis = await analyzer.analyzeFinding(finding, finding.target);

      return { success: true, analysis };
    } catch (e: any) {
      console.error('[AI] Analysis failed:', e);
      return { success: false, reason: e.message };
    }
  });
}
