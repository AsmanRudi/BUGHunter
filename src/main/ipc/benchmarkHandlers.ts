// src/main/ipc/benchmarkHandlers.ts
import { ipcMain } from 'electron';
import { BenchmarkEngine } from '../core/BenchmarkEngine';
import { activeSession } from './authHandlers';

export function registerBenchmarkHandlers() {
  ipcMain.handle('run-benchmark', async (_, targetUrl: string) => {
    try {
      if (!activeSession || (activeSession.role !== 'ADMIN' && activeSession.role !== 'OWNER')) {
        return { success: false, reason: 'Akses Ditolak. Hanya ADMIN atau OWNER yang dapat menjalankan benchmark.' };
      }
      
      const results = await BenchmarkEngine.runOwaspBenchmark(targetUrl);
      return { success: true, results };
    } catch (e: any) {
      return { success: false, reason: e.message };
    }
  });
}
