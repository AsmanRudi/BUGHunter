import { ipcMain } from 'electron';
import { db } from '../db/db';
import { HttpEngine } from '../core/HttpEngine';
import { FindingEngine, StandardFinding } from '../core/FindingEngine';
import { ActiveScannerEngine } from '../core/ActiveScannerEngine';
import { RiskEngine } from '../core/RiskEngine';
import { OpenApiParser } from '../core/OpenApiParser';

export function registerScannerHandlers() {
  ipcMain.handle('start-passive-scan', async (_, targetId: string) => {
    const target = await db.target.findUnique({
      where: { id: targetId },
      include: {
        asset: {
          include: {
            project: {
              include: { scope: { include: { rules: true } } }
            }
          }
        }
      }
    });

    if (!target || !target.asset.project.scope) {
      throw new Error('Target, Asset, Project or scope not found.');
    }

    // 2. Create Scan Record
    const scan = await db.scan.create({
      data: { targetId, status: 'RUNNING' }
    });

    // 3. Initialize Engine and Scan
    const engine = new HttpEngine(target.asset.projectId, target.asset.project.scanMode as any, target.asset.project.scope.rules as any[]);
    
    try {
      const result = await engine.scanTarget(target.url);

      // 3b. Run Active Scanner on Discovered Endpoints
      const activeFindings = await ActiveScannerEngine.analyze(
        result.endpoints,
        target.url,
        target.asset.project.scanMode as any,
        target.asset.project.scope.rules as any[]
      );

      // 4. Save Findings (with Deduplication via FindingEngine)
      const uniqueFindings = new Map<string, StandardFinding>();
      for (const finding of [...result.findings, ...activeFindings]) {
        const standardFinding: StandardFinding = {
          title: finding.title,
          severity: finding.severity,
          confidence: finding.confidence || 'CERTAIN',
          status: finding.status || 'POTENTIAL',
          description: finding.description,
          remediation: finding.remediation,
          evidence: finding.evidence,
          url: result.url // Use the targetUrl from HttpEngine scan
        };
        FindingEngine.mergeFinding(uniqueFindings, standardFinding);
      }

      // 4a. Save Findings with fingerprint deduplication via upsert (Vulnerability Lifecycle)
      const findingTxs: any[] = [];
      for (const [fingerprint, finding] of uniqueFindings.entries()) {
        findingTxs.push(db.finding.upsert({
          where: { targetId_fingerprint: { targetId, fingerprint } },
          update: {
            scanId: scan.id, // Update to the latest scan that found it
            evidence: finding.evidence,
            updatedAt: new Date()
          },
          create: {
            scanId: scan.id,
            targetId: targetId,
            title: finding.title,
            fingerprint: fingerprint,
            severity: finding.severity,
            confidence: finding.confidence || 'CERTAIN',
            status: finding.status === 'POTENTIAL' ? 'OPEN' : (finding.status || 'OPEN'),
            description: finding.description,
            remediation: finding.remediation,
            evidence: finding.evidence
          }
        }));
      }

      if (findingTxs.length > 0) {
        await db.$transaction(findingTxs);
      }

      // 4b & 4c. Save Technologies & Endpoints via $transaction (Performance Optimization)
      const txs: any[] = [];
      
      for (const tech of result.technologies) {
        txs.push(db.technology.upsert({
          where: { targetId_name: { targetId, name: tech.name } },
          update: { confidence: tech.confidence, evidence: tech.evidence },
          create: { targetId, name: tech.name, confidence: tech.confidence, evidence: tech.evidence }
        }));
      }

      for (const ep of result.endpoints) {
        txs.push(db.endpoint.upsert({
          where: { targetId_url_method: { targetId, url: ep.url, method: ep.method } },
          update: { source: ep.source },
          create: { targetId, url: ep.url, method: ep.method, source: ep.source }
        }));
      }

      if (txs.length > 0) {
        await db.$transaction(txs);
      }

      // 5. Update Scan Status
      await db.scan.update({
        where: { id: scan.id },
        data: { status: 'COMPLETED' }
      });

      // 6. Recalculate Risk Score
      await RiskEngine.calculateAssetRisk(target.assetId);

      return { success: true, scanId: scan.id, result };
    } catch (e: any) {
      await db.scan.update({
        where: { id: scan.id },
        data: { status: 'FAILED' }
      });
      throw e;
    }
  });

  ipcMain.handle('get-scan-results', async (_, targetId: string) => {
    return await db.scan.findMany({
      where: { targetId },
      include: { findings: true },
      orderBy: { createdAt: 'desc' }
    });
  });

  ipcMain.handle('get-target-endpoints', async (_, targetId: string) => {
    return await db.endpoint.findMany({
      where: { targetId },
      orderBy: { url: 'asc' }
    });
  });

  ipcMain.handle('get-target-technologies', async (_, targetId: string) => {
    return await db.technology.findMany({
      where: { targetId },
      orderBy: { name: 'asc' }
    });
  });

  ipcMain.handle('delete-scan', async (_, scanId: string) => {
    return await db.scan.delete({
      where: { id: scanId }
    });
  });

  ipcMain.handle('import-openapi', async (_, targetId: string, jsonString: string) => {
    try {
      const endpoints = OpenApiParser.parse(jsonString);
      if (endpoints.length === 0) {
        return { success: false, reason: 'Tidak ada endpoint yang berhasil diekstrak.' };
      }

      const txs = endpoints.map(ep => 
        db.endpoint.upsert({
          where: { targetId_url_method: { targetId, url: ep.url, method: ep.method } },
          update: { source: 'OpenAPI' },
          create: { targetId, url: ep.url, method: ep.method, source: 'OpenAPI' }
        })
      );

      await db.$transaction(txs);
      return { success: true, count: endpoints.length };
    } catch (e: any) {
      console.error('Failed to import OpenAPI:', e);
      return { success: false, reason: e.message };
    }
  });
}
