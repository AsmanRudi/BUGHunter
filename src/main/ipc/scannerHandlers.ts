import { ipcMain } from 'electron';
import { db } from '../db/db';
import { HttpEngine } from '../core/HttpEngine';
import { FindingEngine, StandardFinding } from '../core/FindingEngine';
import { ActiveScannerEngine, ScanCoverage } from '../core/ActiveScannerEngine';
import { RiskEngine } from '../core/RiskEngine';
import { OpenApiParser } from '../core/OpenApiParser';
import { TargetEngine } from '../core/TargetEngine';
import { ScopeEngine, ScopeRule, ScanMode } from '../core/ScopeEngine';
import { DiscoveredEndpoint, ScanSession, endpointKey } from '../core/endpoints';
import { BrowserSession } from '../scan/BrowserSession';
import { csrfFindings } from '../core/csrf';
import { activeSession } from './authHandlers';

export interface ScanOptions {
  active?: boolean;
  authorized?: boolean;
  includePost?: boolean;
  renderJs?: boolean;
}

const sessions = new Map<string, BrowserSession>(); // by target id and account
const running = new Map<string, AbortController>(); // by target id

export function assertCanTest() {
  if (!activeSession || activeSession.role === 'VIEWER') {
    throw new Error('Peran Anda tidak diizinkan menjalankan pengujian terhadap target.');
  }
}

export async function loadTarget(targetId: string) {
  const target = await db.target.findUnique({
    where: { id: targetId },
    include: { asset: { include: { project: { include: { scope: { include: { rules: true } } } } } } }
  });
  if (!target || !target.asset.project.scope) {
    throw new Error('Target, Asset, Project or scope not found.');
  }
  const root = TargetEngine.normalizeTargetUrl(target.url);
  if (!root) throw new Error('URL target tidak valid.');
  const mode = target.asset.project.scanMode as ScanMode;
  const rules = target.asset.project.scope.rules as unknown as ScopeRule[];
  const settings = await db.userSettings.findFirst();
  return {
    target,
    rootUrl: root.href,
    mode,
    rules,
    delayMs: settings?.globalScanDelay ?? 500,
    isAllowed: (url: string) => ScopeEngine.isAllowedTarget(url, root.href, mode, rules)
  };
}

const sessionKey = (targetId: string, account: number) => (account === 2 ? `${targetId}-second` : targetId);

export function browserSession(targetId: string, isAllowed: (url: string) => boolean, account = 1): BrowserSession {
  const key = sessionKey(targetId, account);
  let browser = sessions.get(key);
  if (!browser) sessions.set(key, (browser = new BrowserSession(key)));
  browser.isAllowed = isAllowed;
  return browser;
}

function toStandard(finding: any, fallbackUrl: string, authenticated: boolean): StandardFinding {
  const url = finding.url || fallbackUrl;
  return {
    title: finding.title,
    severity: finding.severity,
    confidence: finding.confidence || 'CERTAIN',
    status: finding.status || 'POTENTIAL',
    description: finding.description,
    remediation: finding.remediation,
    evidence: finding.evidence,
    url,
    method: finding.method,
    parameter: finding.parameter,
    fingerprintScope: finding.fingerprintScope || 'ENDPOINT',
    retest: finding.retest || {
      scanner: 'passive',
      url,
      endpoint: { url, method: 'GET', source: 'Passive' },
      authenticated
    }
  };
}

async function saveFindings(targetId: string, scanId: string, findings: StandardFinding[]) {
  const unique = new Map<string, StandardFinding>();
  for (const finding of findings) FindingEngine.mergeFinding(unique, finding);

  const txs: any[] = [];
  for (const [fingerprint, finding] of unique.entries()) {
    const retest = JSON.stringify(finding.retest);
    // A finding marked fixed that shows up again is not fixed.
    txs.push(db.finding.updateMany({
      where: { targetId, fingerprint, status: { in: ['FIXED', 'RESOLVED'] } },
      data: { status: 'STILL_PRESENT' }
    }));
    txs.push(db.finding.upsert({
      where: { targetId_fingerprint: { targetId, fingerprint } },
      update: { scanId, evidence: finding.evidence, retest, updatedAt: new Date() },
      create: {
        scanId,
        targetId,
        title: finding.title,
        fingerprint,
        severity: finding.severity,
        confidence: finding.confidence,
        status: finding.status === 'POTENTIAL' ? 'OPEN' : finding.status,
        description: finding.description,
        remediation: finding.remediation,
        evidence: finding.evidence,
        retest
      }
    }));
  }
  if (txs.length > 0) await db.$transaction(txs);
}

async function saveEndpoints(targetId: string, endpoints: DiscoveredEndpoint[]) {
  const rows = new Map<string, { ep: DiscoveredEndpoint; names: Map<string, any> }>();
  for (const ep of endpoints) {
    const key = `${ep.method} ${ep.url}`;
    const row = rows.get(key) || { ep, names: new Map() };
    for (const p of ep.params || []) row.names.set(`${p.in}:${p.name}`, p);
    rows.set(key, row);
  }

  const txs = Array.from(rows.values(), ({ ep, names }) => {
    const params = names.size
      // Values are not stored: they may hold tokens or personal data.
      ? JSON.stringify({ params: Array.from(names.values(), p => ({ name: p.name, in: p.in, value: '1' })), bodyType: ep.bodyType })
      : undefined;
    return db.endpoint.upsert({
      where: { targetId_url_method: { targetId, url: ep.url, method: ep.method } },
      update: ep.source === 'OpenAPI' ? { source: ep.source, params } : {},
      create: { targetId, url: ep.url, method: ep.method, source: ep.source, params }
    });
  });
  if (txs.length > 0) await db.$transaction(txs);
}

/** Endpoints imported from OpenAPI are tested even when the crawler cannot reach them. */
async function importedEndpoints(targetId: string, rootUrl: string): Promise<DiscoveredEndpoint[]> {
  const rows = await db.endpoint.findMany({ where: { targetId, source: 'OpenAPI' } });
  return rows.map(row => ({
    url: row.url.startsWith('/') ? new URL(rootUrl).origin + row.url : row.url,
    method: row.method,
    source: 'OpenAPI',
    ...(row.params ? JSON.parse(row.params) : {})
  }));
}

export function registerScannerHandlers() {
  ipcMain.handle('start-scan', async (_, targetId: string, options: ScanOptions = {}) => {
    if (options.active) {
      assertCanTest();
      if (options.authorized !== true) throw new Error('Scan aktif memerlukan konfirmasi izin pengujian.');
    }
    if (running.has(targetId)) throw new Error('Target ini sedang dipindai.');

    const { target, rootUrl, mode, rules, delayMs, isAllowed } = await loadTarget(targetId);
    const controller = new AbortController();
    running.set(targetId, controller);
    let scanId: string | undefined;

    try {
      scanId = (await db.scan.create({ data: { targetId, status: 'RUNNING' } })).id;

      const existing = sessions.get(targetId);
      const browser = existing?.authenticated || options.renderJs ? browserSession(targetId, isAllowed) : undefined;
      const session: ScanSession | undefined = browser && {
        authenticated: browser.authenticated,
        headers: url => browser.headers(url),
        render: options.renderJs ? url => browser.render(url) : undefined,
        execute: options.renderJs ? (url, expression) => browser.execute(url, expression) : undefined
      };
      const second = sessions.get(sessionKey(targetId, 2));

      const engine = new HttpEngine(target.asset.projectId, mode, rules);
      const result = await engine.scanTarget(rootUrl, { session, delayMs, abortSignal: controller.signal });

      const endpoints = new Map<string, DiscoveredEndpoint>();
      for (const ep of [...result.endpoints, ...await importedEndpoints(targetId, rootUrl)]) {
        endpoints.set(endpointKey(ep), ep);
      }

      let coverage: ScanCoverage | undefined;
      let activeFindings: StandardFinding[] = [];
      if (options.active && !controller.signal.aborted) {
        const active = await ActiveScannerEngine.analyze(Array.from(endpoints.values()), rootUrl, mode, rules, {
          session,
          secondSession: second?.authenticated ? second : undefined,
          delayMs,
          abortSignal: controller.signal,
          includePost: options.includePost
        });
        coverage = active.coverage;
        activeFindings = active.findings;
      }

      const authenticated = !!session?.authenticated;
      const formFindings = csrfFindings(result.endpoints);
      await saveFindings(targetId, scanId, [...result.findings, ...formFindings, ...activeFindings].map(f => toStandard(f, result.url, authenticated)));

      for (const tech of result.technologies) {
        await db.technology.upsert({
          where: { targetId_name: { targetId, name: tech.name } },
          update: { confidence: tech.confidence, evidence: tech.evidence },
          create: { targetId, name: tech.name, confidence: tech.confidence, evidence: tech.evidence }
        });
      }
      await saveEndpoints(targetId, result.endpoints);

      const status = controller.signal.aborted ? 'CANCELLED' : 'COMPLETED';
      const summary = JSON.stringify({
        active: !!options.active,
        authenticated,
        renderJs: !!options.renderJs,
        endpoints: endpoints.size,
        coverage: coverage && { ...coverage, skipped: coverage.skipped.slice(0, 200), skippedTotal: coverage.skipped.length }
      });
      await db.scan.update({ where: { id: scanId }, data: { status, summary } });
      await RiskEngine.calculateAssetRisk(target.assetId);
      return { success: true, scanId, status };
    } catch (e: any) {
      if (scanId) {
        await db.scan.update({ where: { id: scanId }, data: { status: controller.signal.aborted ? 'CANCELLED' : 'FAILED' } });
      }
      if (controller.signal.aborted) return { success: true, scanId, status: 'CANCELLED' };
      throw e;
    } finally {
      running.delete(targetId);
    }
  });

  ipcMain.handle('stop-scan', async (_, targetId: string) => {
    running.get(targetId)?.abort();
  });

  ipcMain.handle('login-target', async (_, targetId: string, account = 1) => {
    assertCanTest();
    const { rootUrl, isAllowed } = await loadTarget(targetId);
    if (!isAllowed(rootUrl)) throw new Error('Target di luar scope.');
    return { authenticated: await browserSession(targetId, isAllowed, account).login(rootUrl) };
  });

  ipcMain.handle('logout-target', async (_, targetId: string) => {
    for (const account of [1, 2]) {
      const key = sessionKey(targetId, account);
      await sessions.get(key)?.clear();
      sessions.delete(key);
    }
  });

  ipcMain.handle('get-target-session', async (_, targetId: string) => ({
    authenticated: !!sessions.get(targetId)?.authenticated,
    second: !!sessions.get(sessionKey(targetId, 2))?.authenticated
  }));

  ipcMain.handle('get-scan-results', async (_, targetId: string) => {
    const scans = await db.scan.findMany({
      where: { targetId },
      include: { findings: true },
      orderBy: { createdAt: 'desc' }
    });
    return scans.map(scan => ({ ...scan, findings: scan.findings.map(({ retest: _retest, ...finding }) => finding) }));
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
      const parsed = OpenApiParser.parse(jsonString);
      if (parsed.length === 0) {
        return { success: false, reason: 'Tidak ada endpoint yang berhasil diekstrak.' };
      }

      const { rootUrl } = await loadTarget(targetId);
      const origin = new URL(rootUrl).origin;
      await saveEndpoints(targetId, parsed.map(ep => ({ ...ep, url: origin + ep.url })));
      return { success: true, count: parsed.length };
    } catch (e: any) {
      console.error('Failed to import OpenAPI:', e);
      return { success: false, reason: e.message };
    }
  });
}
