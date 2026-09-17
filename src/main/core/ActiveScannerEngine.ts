import { IActiveScanner } from './scanners/IActiveScanner';
import { MockExampleScanner } from './scanners/MockExampleScanner';
import { AsyncQueue } from './AsyncQueue';
import { DiscoveredEndpoint } from './Crawler';
import { StandardFinding } from './FindingEngine';
import { ScopeEngine, ScopeRule, ScanMode } from './ScopeEngine';

export class ActiveScannerEngine {
  private static scanners: IActiveScanner[] = [];
  private static isInitialized = false;

  public static initialize() {
    if (this.isInitialized) return;
    
    // Register abstract/mock scanners here
    this.scanners.push(new MockExampleScanner());
    
    this.isInitialized = true;
  }

  public static async analyze(
    endpoints: DiscoveredEndpoint[],
    rootUrl: string,
    mode: ScanMode,
    scopeRules: ScopeRule[],
    concurrency: number = 5,
    abortSignal?: AbortSignal
  ): Promise<StandardFinding[]> {
    this.initialize();
    
    const queue = new AsyncQueue(concurrency, abortSignal);
    const findings: StandardFinding[] = [];

    for (const endpoint of endpoints) {
      if (abortSignal?.aborted) break;

      // CRITICAL SECURITY BOUNDARY: TargetGuard must authorize every single endpoint
      // before active scanners are allowed to touch it.
      const isAuthorized = ScopeEngine.isAllowedTarget(endpoint.url, rootUrl, mode, scopeRules);
      
      if (!isAuthorized) {
        console.warn(`[SECURITY] ActiveScannerEngine blocked out-of-scope endpoint: ${endpoint.url}`);
        continue;
      }

      for (const scanner of this.scanners) {
        // Enqueue the scanning task for this specific plugin and endpoint
        queue.enqueue(async () => {
          if (abortSignal?.aborted) return;
          try {
            const result = await scanner.scan(endpoint, abortSignal);
            findings.push(...result);
          } catch (e: any) {
            console.error(`[ERROR] Scanner ${scanner.getName()} failed on ${endpoint.url}: ${e.message}`);
          }
        }).catch(() => {}); // Catch queue aborts
      }
    }

    await queue.waitUntilEmpty();
    return findings;
  }
}
