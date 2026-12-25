import { URL } from 'url';

export interface EndpointParam {
  name: string;
  value: string;
  in: 'query' | 'body' | 'path';
}

export interface DiscoveredEndpoint {
  url: string; // without query string; path parameters stay as {name}
  method: string;
  source: string;
  params?: EndpointParam[];
  bodyType?: 'json';
  /** Why this endpoint must not be actively tested. */
  unsafe?: string;
}

/** Supplies authentication and optional browser rendering, so the core stays free of Electron. */
export interface ScanSession {
  authenticated: boolean;
  headers(url: string): Promise<Record<string, string>>;
  render?(url: string): Promise<{ html: string; requests: DiscoveredEndpoint[] }>;
  /** Loads the URL in a real browser and returns the value of a JavaScript expression. */
  execute?(url: string, expression: string): Promise<unknown>;
}

// Following these with a logged-in session could end the session or change data, even via GET.
const RISKY_URL = /log[-_]?(out|off)|sign[-_]?(out|off)|(?:[/_=&?.-])(delete|remove|destroy|unsubscribe|hapus|keluar)/i;

export const isRiskyUrl = (url: string) => {
  const { pathname, search } = new URL(url);
  return RISKY_URL.test(pathname + search);
};

export function parseEndpoint(raw: string, base: string, method: string, source: string): DiscoveredEndpoint {
  const url = new URL(raw, base);
  const params: EndpointParam[] = Array.from(url.searchParams, ([name, value]) => ({ name, value, in: 'query' as const }));
  url.search = '';
  url.hash = '';
  let href = url.href;
  if (raw.includes('{')) {
    href = href.replace(/%7B([^%/]+)%7D/gi, '{$1}');
    for (const [, name] of href.matchAll(/\{([^{}/]+)\}/g)) params.push({ name, value: '1', in: 'path' });
  }
  return { url: href, method: method.toUpperCase(), source, params };
}

/** Two endpoints are the same when path, method and parameter names match; values are ignored. */
export function endpointKey(ep: DiscoveredEndpoint): string {
  const names = (ep.params || []).map(p => `${p.in}:${p.name}`).sort();
  return `${ep.method} ${ep.url} ${Array.from(new Set(names)).join('&')}`;
}

export function buildRequest(ep: DiscoveredEndpoint, param?: EndpointParam, value?: string): { url: string; body?: string } {
  const query = new URLSearchParams();
  const body = new URLSearchParams();
  let href = ep.url;
  for (const p of ep.params || []) {
    const v = p === param ? value! : p.value;
    if (p.in === 'path') href = href.replace(`{${p.name}}`, () => encodeURIComponent(v));
    else (p.in === 'body' ? body : query).append(p.name, v);
  }
  const url = new URL(href);
  url.search = query.toString();
  if (ep.method === 'GET') return { url: url.href };
  return { url: url.href, body: ep.bodyType === 'json' ? JSON.stringify(Object.fromEntries(body)) : body.toString() };
}
