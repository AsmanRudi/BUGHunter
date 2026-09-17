import * as cheerio from 'cheerio';
import axios from 'axios';
import * as https from 'https';
import { ScopeEngine, ScopeRule, ScanMode } from './ScopeEngine';
import { TargetEngine } from './TargetEngine';
import { AsyncQueue } from './AsyncQueue';
import { URL } from 'url';

export interface DiscoveredEndpoint {
  url: string;
  method: string;
  source: string;
}

export class Crawler {
  /**
   * Safely extracts and normalizes URLs from HTML content.
   */
  public static extractEndpoints(
    htmlContent: string,
    baseUrl: string,
    mode: ScanMode,
    scopeRules: ScopeRule[]
  ): DiscoveredEndpoint[] {
    const endpoints: DiscoveredEndpoint[] = [];
    const $ = cheerio.load(htmlContent);
    const base = TargetEngine.normalizeTargetUrl(baseUrl);
    if (!base) return endpoints;

    const addEndpoint = (href: string, method: string, source: string) => {
      try {
        const resolvedUrl = new URL(href, base.href);
        resolvedUrl.search = ''; // Basic dedup by removing query for URL counting
        resolvedUrl.hash = '';
        const cleanUrl = resolvedUrl.href;
        
        // Final sanity check before passing to Scope Guard
        if (!TargetEngine.normalizeTargetUrl(cleanUrl)) return;

        if (ScopeEngine.isAllowedTarget(cleanUrl, baseUrl, mode, scopeRules)) {
          if (!endpoints.some(e => e.url === cleanUrl && e.method === method)) {
            endpoints.push({ url: cleanUrl, method, source });
          }
        }
      } catch (e) {}
    };

    $('a[href]').each((_, el) => {
      const href = $(el).attr('href');
      if (href && !href.startsWith('javascript:') && !href.startsWith('mailto:')) {
        addEndpoint(href, 'GET', 'HTML Link (a href)');
      }
    });

    $('form[action]').each((_, el) => {
      const action = $(el).attr('action');
      const method = ($(el).attr('method') || 'GET').toUpperCase();
      if (action) addEndpoint(action, method, 'HTML Form (action)');
    });

    $('script[src]').each((_, el) => {
      const src = $(el).attr('src');
      if (src) addEndpoint(src, 'GET', 'HTML Script (src)');
    });

    return endpoints;
  }

  /**
   * Runs a recursive crawl starting from rootUrl.
   */
  public static async crawl(
    rootUrl: string,
    mode: ScanMode,
    scopeRules: ScopeRule[],
    maxDepth: number = 2,
    maxUrls: number = 50,
    concurrency: number = 5,
    abortSignal?: AbortSignal
  ): Promise<DiscoveredEndpoint[]> {
    const queue = new AsyncQueue(concurrency, abortSignal);
    const visited = new Set<string>();
    const discoveredEndpoints: DiscoveredEndpoint[] = [];
    const httpsAgent = new https.Agent({ rejectUnauthorized: false });

    console.log(`[INFO] Crawler started on ${rootUrl} with maxDepth=${maxDepth}, maxUrls=${maxUrls}`);

    const processUrl = async (url: string, depth: number) => {
      if (visited.size >= maxUrls || abortSignal?.aborted) return;
      visited.add(url);

      try {
        const response = await axios.get(url, { 
          httpsAgent, 
          timeout: 5000,
          validateStatus: () => true 
        });

        if (abortSignal?.aborted) return;
        
        if (response.status < 400 && !discoveredEndpoints.some(e => e.url === url)) {
            discoveredEndpoints.push({ url: url, method: 'GET', source: 'Crawler Discovery' });
        }

        const htmlContent = typeof response.data === 'string' ? response.data : '';
        if (!htmlContent) return;

        const extracted = this.extractEndpoints(htmlContent, url, mode, scopeRules);
        
        for (const ep of extracted) {
          if (!discoveredEndpoints.some(e => e.url === ep.url && e.method === ep.method)) {
            discoveredEndpoints.push(ep);
          }

          if (depth < maxDepth && ep.method === 'GET' && !visited.has(ep.url)) {
            // Prevent pushing to queue if we already have too many
            if (visited.size + queue.pending + queue.active < maxUrls) {
              queue.enqueue(() => processUrl(ep.url, depth + 1)).catch(() => {}); // Catch aborts
            }
          }
        }
      } catch (e: any) {
        console.log(`[WARN] Crawler failed to fetch ${url}: ${e.message}`);
      }
    };

    queue.enqueue(() => processUrl(rootUrl, 0)).catch(() => {});
    await queue.waitUntilEmpty();

    console.log(`[INFO] Scan completed. Found ${discoveredEndpoints.length} valid endpoints.`);
    return discoveredEndpoints;
  }
}
