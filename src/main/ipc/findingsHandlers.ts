import { ipcMain, dialog } from 'electron';
import * as fs from 'fs';
import { db } from '../db/db';
import { ReportingEngine } from '../core/ReportingEngine';
import { RiskEngine } from '../core/RiskEngine';
import { retest } from '../core/RetestEngine';
import { assertCanTest, browserSession, loadTarget } from './scannerHandlers';

export function registerFindingsHandlers() {
  ipcMain.handle('get-all-findings', async () => {
    const findings = await db.finding.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        scan: {
          include: {
            target: {
              include: {
                asset: {
                  include: {
                    project: true
                  }
                }
              }
            }
          }
        }
      }
    });
    // Retest data stays in the main process.
    return findings.map(({ retest: _retest, ...finding }) => finding);
  });

  ipcMain.handle('generate-report', async (_, projectId: string) => {
    try {
      const reportMarkdown = await ReportingEngine.generateMarkdownReport(projectId);
      
      const { canceled, filePath } = await dialog.showSaveDialog({
        title: 'Save Security Report',
        defaultPath: 'Security_Assessment_Report.md',
        filters: [
          { name: 'Markdown Document', extensions: ['md'] },
          { name: 'All Files', extensions: ['*'] }
        ]
      });

      if (canceled || !filePath) {
        return { success: false, reason: 'canceled' };
      }

      fs.writeFileSync(filePath, reportMarkdown, 'utf8');
      return { success: true, filePath };
    } catch (e: any) {
      console.error('Failed to generate report:', e);
      return { success: false, reason: e.message };
    }
  });

  ipcMain.handle('retest-finding', async (_, findingId: string) => {
    try {
      assertCanTest();
      const finding = await db.finding.findUnique({ where: { id: findingId } });
      if (!finding) return { success: false, reason: 'Temuan tidak ditemukan.' };
      if (!finding.retest) return { success: false, reason: 'Temuan lama tanpa data uji ulang. Jalankan scan baru pada target ini.' };

      const info = JSON.parse(finding.retest);
      const { target, rootUrl, mode, rules, delayMs, isAllowed } = await loadTarget(finding.targetId);
      const needsBrowser = info.authenticated || info.scanner === 'DOM XSS';
      const session = needsBrowser ? browserSession(finding.targetId, isAllowed) : undefined;
      const secondSession = info.secondAccount ? browserSession(finding.targetId, isAllowed, 2) : undefined;
      const result = await retest(info, finding.title, rootUrl, mode, rules, { session, secondSession, delayMs });
      if (!result.status) return { success: false, reason: result.detail };

      await db.finding.update({ where: { id: findingId }, data: { status: result.status } });
      await db.findingComment.create({
        data: { findingId, content: `Retest: ${result.status}. ${result.detail}` }
      });
      await RiskEngine.calculateAssetRisk(target.assetId);
      return { success: true, status: result.status };
    } catch (e: any) {
      console.error('Failed to retest finding:', e);
      return { success: false, reason: e.message };
    }
  });
}
