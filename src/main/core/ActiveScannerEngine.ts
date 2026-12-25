import { IActiveScanner } from './scanners/IActiveScanner';
import { XssScanner } from './scanners/XssScanner';
import { SqlInjectionScanner } from './scanners/SqlInjectionScanner';
import { OpenRedirectScanner } from './scanners/OpenRedirectScanner';
import { PathTraversalScanner } from './scanners/PathTraversalScanner';
import { TemplateInjectionScanner } from './scanners/TemplateInjectionScanner';
import { CorsScanner } from './scanners/CorsScanner';
import { SensitiveFileScanner } from './scanners/SensitiveFileScanner';
import { CommandInjectionScanner } from './scanners/CommandInjectionScanner';
import { SsrfScanner } from './scanners/SsrfScanner';
import { HeaderInjectionScanner } from './scanners/HeaderInjectionScanner';
import { DomXssScanner } from './scanners/DomXssScanner';
import { AccessControlScanner } from './scanners/AccessControlScanner';
import { AsyncQueue } from './AsyncQueue';
import { DiscoveredEndpoint, EndpointParam, buildRequest, isRiskyUrl } from './endpoints';
import { StandardFinding } from './FindingEngine';
import { ProbeClient, ProbeOptions, TESTED_METHODS } from './ProbeClient';
import { ScopeRule, ScanMode } from './ScopeEngine';

export interface ScanCoverage {
  requests: number;
  blocked: number;
  limitReached: boolean;
  parameters: number;
  checks: { name: string; runs: number; errors: number }[];
  skipped: { url: string; method: string; reason: string }[];
}

export interface ActiveScanOptions extends ProbeOptions {
  concurrency?: number;
  includePost?: boolean;
}

const STATIC_FILE = /\.(?:js|mjs|css|map|png|jpe?g|gif|svg|webp|ico|woff2?|ttf|mp4|pdf)$/i;

export class ActiveScannerEngine {
  public static readonly scanners: IActiveScanner[] = [
    XssScanner,
    SqlInjectionScanner,
    OpenRedirectScanner,
    PathTraversalScanner,
    TemplateInjectionScanner,
    CorsScanner,
    SensitiveFileScanner,
    CommandInjectionScanner,
    SsrfScanner,
    HeaderInjectionScanner,
    DomXssScanner,
    AccessControlScanner
  ];

  public static async analyze(
    endpoints: DiscoveredEndpoint[],
    rootUrl: string,
    mode: ScanMode,
    scopeRules: ScopeRule[],
    options: ActiveScanOptions = {}
  ): Promise<{ findings: StandardFinding[]; coverage: ScanCoverage }> {
    const { abortSignal } = options;
    const client = new ProbeClient(rootUrl, mode, scopeRules, options);
    const queue = new AsyncQueue(options.concurrency ?? 5, abortSignal);
    const findings: StandardFinding[] = [];
    const skipped: ScanCoverage['skipped'] = [];
    const checks = new Map(this.scanners.map(s => [s, { name: s.getName(), runs: 0, errors: 0 }]));
    let parameters = 0;

    const run = (scanner: IActiveScanner, endpoint: DiscoveredEndpoint, param?: EndpointParam) => {
      queue.enqueue(async () => {
        const check = checks.get(scanner)!;
        try {
          const result = await scanner.scan(endpoint, client, param);
          check.runs++;
          findings.push(...result.map(finding => ({
            ...finding,
            retest: { scanner: scanner.getName(), url: finding.url, endpoint, param, authenticated: !!options.session?.authenticated, secondAccount: client.hasSecondAccount }
          })));
        } catch (e: any) {
          if (abortSignal?.aborted) return;
          check.errors++;
          console.error(`[ERROR] Scanner ${scanner.getName()} failed on ${endpoint.url}: ${e.message}`);
        }
      }).catch(() => {}); // Catch queue aborts
    };

    const byLevel = (level: IActiveScanner['level']) => this.scanners.filter(s => s.level === level && (s !== DomXssScanner || client.canExecute));

    if (client.isAllowed(rootUrl)) {
      const root = { url: new URL(rootUrl).href, method: 'GET', source: 'Target' };
      byLevel('target').forEach(scanner => run(scanner, root));
    }

    for (const endpoint of endpoints) {
      const reason = this.skipReason(endpoint, client, !!options.includePost);
      if (reason) {
        skipped.push({ url: endpoint.url, method: endpoint.method, reason });
        continue;
      }
      if (endpoint.method === 'GET') byLevel('endpoint').forEach(scanner => run(scanner, endpoint));
      for (const param of endpoint.params || []) {
        parameters++;
        byLevel('param').forEach(scanner => run(scanner, endpoint, param));
      }
    }

    await queue.waitUntilEmpty();
    return {
      findings,
      coverage: { requests: client.requests, blocked: client.blocked, limitReached: client.limitReached, parameters, checks: Array.from(checks.values()), skipped }
    };
  }

  private static skipReason(endpoint: DiscoveredEndpoint, client: ProbeClient, includePost: boolean): string | null {
    const { url } = buildRequest(endpoint);
    if (endpoint.unsafe) return endpoint.unsafe;
    // CRITICAL SECURITY BOUNDARY: ProbeClient checks scope again for every request.
    if (!client.isAllowed(url)) return 'Di luar scope';
    if (isRiskyUrl(url)) return 'Berisiko mengubah data atau mengakhiri sesi';
    if (!TESTED_METHODS.includes(endpoint.method)) return `Metode ${endpoint.method} tidak diuji`;
    if (endpoint.method !== 'GET' && !includePost) return `${endpoint.method} tidak diaktifkan`;
    if (endpoint.method !== 'GET' && !endpoint.params?.length) return `Isi permintaan ${endpoint.method} tidak diketahui`;
    if (STATIC_FILE.test(new URL(url).pathname)) return 'Berkas statis';
    return null;
  }
}
