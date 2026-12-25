import { ipcMain, dialog, BrowserWindow } from 'electron';
import { db } from '../db/db';
import * as fs from 'fs';
import * as path from 'path';
import { ReportEngine } from '../core/ReportEngine';

export function registerReportHandlers() {
  ipcMain.handle('export-report', async (event, scanId: string, format: 'json' | 'html' | 'pdf') => {
    // 1. Fetch scan data
    const scan = await db.scan.findUnique({
      where: { id: scanId },
      include: {
        target: {
          include: { 
            asset: {
              include: { project: true }
            }
          }
        },
        findings: {
          orderBy: { severity: 'asc' } // Actually severity string sorting is alphabetical, better custom sort if needed
        }
      }
    });

    if (!scan) throw new Error('Scan not found');

    // 2. Format Data & Redact
    const redactedFindings = scan.findings.map(({ retest: _retest, ...f }) => ({
      ...f,
      evidence: ReportEngine.redactEvidence(f.evidence || '')
    }));

    const reportData = {
      project: scan.target.asset.project.name,
      target: scan.target.url,
      scanDate: scan.createdAt.toISOString(),
      status: scan.status,
      totalFindings: redactedFindings.length,
      findings: redactedFindings
    };

    // 3. Get User Settings for Branding
    const settings = await db.userSettings.findFirst();
    const reportTitle = settings?.reportTitle || 'BugHunter Pro - Scan Report';
    const reportLogo = settings?.reportLogo; // Base64 string

    // 4. Ask user where to save
    let defaultExt = format;
    let filters = [{ name: format.toUpperCase(), extensions: [format] }];

    const { filePath } = await dialog.showSaveDialog({
      title: 'Save Report',
      defaultPath: `BugHunter_Report_${scan.target.hostname}_${new Date().toISOString().split('T')[0]}.${defaultExt}`,
      filters: filters
    });

    if (!filePath) return { success: false, reason: 'Cancelled' };

    // 5. Generate Content
    let content = '';
    if (format === 'json') {
      content = JSON.stringify(reportData, null, 2);
    } else {
      // Titles, evidence and URLs come from the scanned site and may contain markup.
      const esc = (value: unknown) => String(value ?? '')
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      content = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${esc(reportTitle)}</title>
  <style>
    body { font-family: -apple-system, system-ui, sans-serif; margin: 40px; color: #333; }
    .header { display: flex; align-items: center; border-bottom: 2px solid #e5e7eb; padding-bottom: 20px; margin-bottom: 20px; }
    .header img { max-height: 60px; margin-right: 20px; }
    .header h1 { color: #2563eb; margin: 0; }
    .meta { background: #f3f4f6; padding: 20px; border-radius: 8px; margin-bottom: 30px; }
    .finding { border: 1px solid #e5e7eb; border-left: 4px solid #3b82f6; padding: 15px; margin-bottom: 20px; border-radius: 4px; page-break-inside: avoid; }
    .finding.CRITICAL { border-left-color: #ef4444; }
    .finding.HIGH { border-left-color: #f97316; }
    .finding.MEDIUM { border-left-color: #eab308; }
    .finding.LOW { border-left-color: #3b82f6; }
    .finding.INFORMATIONAL { border-left-color: #9ca3af; }
    .badge { display: inline-block; padding: 4px 8px; border-radius: 4px; font-size: 12px; font-weight: bold; margin-right: 10px; color: white;}
    .bg-CRITICAL { background: #ef4444; }
    .bg-HIGH { background: #f97316; }
    .bg-MEDIUM { background: #eab308; }
    .bg-LOW { background: #3b82f6; }
    .bg-INFORMATIONAL { background: #9ca3af; }
    .evidence { background: #1f2937; color: #f3f4f6; padding: 10px; font-family: monospace; white-space: pre-wrap; overflow-x: auto;}
  </style>
</head>
<body>
  <div class="header">
    ${reportLogo ? `<img src="${esc(reportLogo)}" alt="Logo" />` : ''}
    <h1>${esc(reportTitle)}</h1>
  </div>
  <div class="meta">
    <p><strong>Project:</strong> ${esc(reportData.project)}</p>
    <p><strong>Target:</strong> ${esc(reportData.target)}</p>
    <p><strong>Scan Date:</strong> ${new Date(reportData.scanDate).toLocaleString()}</p>
    <p><strong>Total Findings:</strong> ${reportData.totalFindings}</p>
  </div>
  
  <h2>Vulnerabilities Identified</h2>
  ${reportData.findings.map(f => `
    <div class="finding ${esc(f.severity)}">
      <div style="margin-bottom: 10px;">
        <span class="badge bg-${esc(f.severity)}">${esc(f.severity)}</span>
        <span class="badge" style="background:#6b7280">${esc(f.confidence)}</span>
        <span class="badge" style="background:#4b5563">${esc(f.status)}</span>
        <strong style="font-size: 18px;">${esc(f.title)}</strong>
      </div>
      <p><strong>Description:</strong><br/>${esc(f.description)}</p>
      ${f.remediation ? `<p><strong>Remediation:</strong><br/>${esc(f.remediation)}</p>` : ''}
      ${f.evidence ? `<strong>Evidence:</strong><div class="evidence">${esc(f.evidence)}</div>` : ''}
    </div>
  `).join('')}
  
  <p style="text-align: center; color: #9ca3af; margin-top: 50px;">Generated by BugHunter Pro</p>
</body>
</html>
      `;
    }

    // 6. Write to file or Print to PDF
    if (format === 'pdf') {
      const win = new BrowserWindow({ show: false, webPreferences: { nodeIntegration: false, javascript: false } });
      await win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(content)}`);
      const pdfBuffer = await win.webContents.printToPDF({
        printBackground: true,
        pageSize: 'A4'
      });
      fs.writeFileSync(filePath, pdfBuffer);
      win.destroy();
    } else {
      fs.writeFileSync(filePath, content, 'utf-8');
    }
    
    return { success: true, filePath };
  });
}
