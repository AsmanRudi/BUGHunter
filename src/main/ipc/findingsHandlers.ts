import { ipcMain, dialog } from 'electron';
import * as fs from 'fs';
import { db } from '../db/db';
import { ReportingEngine } from '../core/ReportingEngine';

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
    return findings;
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

  ipcMain.handle('retest-finding', async (_, findingId: string, status: string) => {
    try {
      const updated = await db.finding.update({
        where: { id: findingId },
        data: { status }
      });

      // Add audit log/comment
      await db.findingComment.create({
        data: {
          findingId,
          content: `Retest performed: Status updated to ${status}`
        }
      });

      return { success: true, data: updated };
    } catch (e: any) {
      console.error('Failed to retest finding:', e);
      return { success: false, reason: e.message };
    }
  });
}
