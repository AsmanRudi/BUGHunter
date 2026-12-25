import type { DiscoveredEndpoint } from './endpoints';

const TOKEN = /csrf|xsrf|token|nonce|authenticity|verification/i;

/** Reads the crawled forms only; nothing is submitted. */
export function csrfFindings(endpoints: DiscoveredEndpoint[]) {
  return endpoints
    .filter(e => e.source === 'HTML Form' && e.method === 'POST' && !e.params?.some(p => TOKEN.test(p.name)))
    .map(e => ({
      title: 'POST Form Without Anti-CSRF Token',
      severity: 'LOW',
      confidence: 'TENTATIVE',
      status: 'POTENTIAL',
      description: 'This form has no field that looks like a CSRF token. SameSite cookies or header checks may still protect it; verify manually.',
      remediation: 'Add a per-session CSRF token and set session cookies to SameSite=Lax or Strict.',
      url: e.url,
      method: e.method,
      evidence: `URL: ${e.url}\nFields: ${(e.params || []).map(p => p.name).join(', ')}`,
      retest: { scanner: 'form', url: e.url, endpoint: e, authenticated: false }
    }));
}
