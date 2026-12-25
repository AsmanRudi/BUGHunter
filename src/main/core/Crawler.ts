import * as cheerio from 'cheerio';
import axios, { AxiosResponse } from 'axios';
import * as https from 'https';
import { ScopeEngine, ScopeRule, ScanMode } from './ScopeEngine';
import { TargetEngine } from './TargetEngine';
import { AsyncQueue } from './AsyncQueue';
import { DiscoveredEndpoint, EndpointParam, ScanSession, buildRequest, endpointKey, isRiskyUrl, parseEndpoint } from './endpoints';
import { URL } from 'url';

export type { DiscoveredEndpoint } from './endpoints';

export interface CrawlOptions {
  session?: ScanSession;
  delayMs?: number;
}

// Fetching more than a few value variants of one route (?id=1, ?id=2, ...) wastes the URL budget.
const MAX_VARIANTS = 3;

const sampleValue = (type: string) =>
  ({ email: 'test@example.com', number: '1', range: '1', tel: '0800000000', url: 'https://example.com', date: '2026-01-01', password: 'Test123!' } as Record<string, string>)[type] || 'test';

export class Crawler {
  /**
   * Safely extracts and normalizes URLs, query parameters and form fields from HTML content.
   */
  public static extractEndpoints(
    htmlContent: string,
    baseUrl: string,
    mode: ScanMode,
    scopeRules: ScopeRule[]
  ): DiscoveredEndpoint[] {
    const endpoints = new Map<string, DiscoveredEndpoint>();
    const $ = cheerio.load(htmlContent);
    const base = TargetEngine.normalizeTargetUrl(baseUrl);
    if (!base) return [];
    const resolveBase = URL.canParse($('base[href]').attr('href') || '', base.href)
      ? new URL($('base[href]').attr('href') || '', base.href).href
      : base.href;

    const add = (href: string, method: string, source: string, fields?: EndpointParam[], unsafe?: string) => {
      try {
        const endpoint = parseEndpoint(href || base.href, resolveBase, method, source);
        // Final sanity check before passing to Scope Guard
        if (!TargetEngine.normalizeTargetUrl(endpoint.url)) return;
        if (!ScopeEngine.isAllowedTarget(endpoint.url, baseUrl, mode, scopeRules)) return;
        if (fields) {
          // A GET form submission replaces the action's query string.
          endpoint.params = endpoint.method === 'GET' ? fields : [...endpoint.params!, ...fields];
          if (unsafe) endpoint.unsafe = unsafe;
        }
        const key = endpointKey(endpoint);
        if (!endpoints.has(key)) endpoints.set(key, endpoint);
      } catch (e) {}
    };

    $('a[href]').each((_, el) => {
      const href = $(el).attr('href')!;
      if (!/^\s*(javascript|mailto|tel|data):/i.test(href) && !href.startsWith('#')) {
        add(href, 'GET', 'HTML Link (a href)');
      }
    });

    $('form').each((_, form) => {
      const method = ($(form).attr('method') || 'GET').toUpperCase();
      if (method !== 'GET' && method !== 'POST') return;
      const fields: EndpointParam[] = [];
      $(form).find('input[name], select[name], textarea[name]').each((_, el) => {
        const type = ($(el).attr('type') || el.tagName).toLowerCase();
        if (['submit', 'button', 'reset', 'image', 'file'].includes(type)) return;
        const value = el.tagName === 'select'
          ? $(el).find('option[selected]').attr('value') ?? $(el).find('option').attr('value')
          : el.tagName === 'textarea' ? $(el).text() : $(el).attr('value');
        fields.push({ name: $(el).attr('name')!, value: value || sampleValue(type), in: method === 'GET' ? 'query' : 'body' });
      });
      $(form).find('button[name], input[type=submit][name]').first().each((_, el) => {
        fields.push({ name: $(el).attr('name')!, value: $(el).attr('value') || '', in: method === 'GET' ? 'query' : 'body' });
      });

      const label = $(form).find('button, input[type=submit]').map((_, el) => $(el).text() || $(el).attr('value') || '').get().join(' ');
      const unsafe = $(form).find('input[type=password]').length > 1 ? 'Form ganti/daftar kata sandi'
        : $(form).find('input[type=file]').length ? 'Form unggah berkas'
        : /delete|remove|destroy|hapus|logout|keluar|bayar|pay|transfer|checkout|reset/i.test(label) ? 'Form berisiko mengubah data'
        : undefined;
      add($(form).attr('action') || '', method, 'HTML Form', fields, unsafe);
    });

    $('script[src]').each((_, el) => add($(el).attr('src')!, 'GET', 'HTML Script (src)'));
    $('iframe[src]').each((_, el) => add($(el).attr('src')!, 'GET', 'HTML Frame (src)'));

    return Array.from(endpoints.values());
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
    abortSignal?: AbortSignal,
    onResponse?: (response: AxiosResponse, url: string) => void,
    initialResponse?: AxiosResponse,
    { session, delayMs = 0 }: CrawlOptions = {}
  ): Promise<DiscoveredEndpoint[]> {
    const queue = new AsyncQueue(concurrency, abortSignal);
    const visited = new Set<string>();
    const variants = new Map<string, number>();
    const discovered = new Map<string, DiscoveredEndpoint>();
    const httpsAgent = new https.Agent({ rejectUnauthorized: false });
    let nextSlot = 0;

    console.log(`[INFO] Crawler started on ${rootUrl} with maxDepth=${maxDepth}, maxUrls=${maxUrls}`);

    const record = (endpoint: DiscoveredEndpoint) => {
      const key = endpointKey(endpoint);
      if (!discovered.has(key)) discovered.set(key, endpoint);
    };

    const follow = (endpoint: DiscoveredEndpoint, depth: number) => {
      if (endpoint.method !== 'GET' || endpoint.unsafe || depth > maxDepth) return;
      const url = buildRequest(endpoint).url;
      const key = endpointKey(endpoint);
      const count = variants.get(key) || 0;
      if (visited.has(url) || count >= MAX_VARIANTS || visited.size >= maxUrls) return;
      variants.set(key, count + 1);
      enqueue(url, depth);
    };

    const enqueue = (url: string, depth: number) => {
      queue.enqueue(() => processUrl(url, depth)).catch(() => {}); // Catch aborts
    };

    const processUrl = async (url: string, depth: number) => {
      if (
        visited.size >= maxUrls ||
        visited.has(url) ||
        abortSignal?.aborted ||
        (url !== rootUrl && isRiskyUrl(url)) ||
        !ScopeEngine.isAllowedTarget(url, rootUrl, mode, scopeRules)
      ) return;
      visited.add(url);

      try {
        let response = url === rootUrl ? initialResponse : undefined;
        if (!response) {
          const slot = Math.max(Date.now(), nextSlot);
          nextSlot = slot + delayMs;
          if (slot > Date.now()) await new Promise(resolve => setTimeout(resolve, slot - Date.now()));
          const headers = await session?.headers(url);
          response = await axios.get(url, {
            httpsAgent,
            maxRedirects: 0,
            timeout: 10000,
            maxContentLength: 5 * 1024 * 1024,
            signal: abortSignal,
            ...(headers && { headers }),
            validateStatus: () => true
          });
        }

        if (abortSignal?.aborted || !response) return;
        onResponse?.(response, url);

        if (response.status < 400) record(parseEndpoint(url, url, 'GET', 'Crawler Discovery'));

        // Redirects are followed here, not by axios, so each hop passes the scope check.
        const location = response.headers?.location;
        if (response.status >= 300 && response.status < 400 && location && URL.canParse(location, url)) {
          const next = parseEndpoint(location, url, 'GET', 'Redirect');
          if (ScopeEngine.isAllowedTarget(next.url, rootUrl, mode, scopeRules)) {
            record(next);
            follow(next, depth);
          }
          return;
        }

        let html = typeof response.data === 'string' ? response.data : '';
        if (!html) return;

        if (session?.render && response.status < 400 && /<script/i.test(html)) {
          const rendered = await session.render(url);
          html = rendered.html || html;
          for (const request of rendered.requests as DiscoveredEndpoint[]) {
            if (!ScopeEngine.isAllowedTarget(request.url, rootUrl, mode, scopeRules)) continue;
            record(request);
            follow(request, depth + 1);
          }
        }

        for (const endpoint of this.extractEndpoints(html, url, mode, scopeRules)) {
          record(endpoint);
          follow(endpoint, depth + 1);
        }
      } catch (e: any) {
        console.log(`[WARN] Crawler failed to fetch ${url}: ${e.message}`);
      }
    };

    enqueue(rootUrl, 0);
    await queue.waitUntilEmpty();

    console.log(`[INFO] Crawl completed. Found ${discovered.size} endpoints.`);
    return Array.from(discovered.values());
  }
}
