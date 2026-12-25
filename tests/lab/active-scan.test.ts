import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ActiveScannerEngine } from '../../src/main/core/ActiveScannerEngine';
import { Crawler } from '../../src/main/core/Crawler';
import { retest } from '../../src/main/core/RetestEngine';
import { OpenApiParser } from '../../src/main/core/OpenApiParser';
import { csrfFindings } from '../../src/main/core/csrf';
import { PassiveScanner } from '../../src/main/core/PassiveScanner';
import { startLab } from './server';

let lab: Awaited<ReturnType<typeof startLab>>;
let result: Awaited<ReturnType<typeof ActiveScannerEngine.analyze>>;

const crawl = (path = '/', options = {}) =>
  Crawler.crawl(lab.origin + path, 'FULL_TARGET', [], 2, 50, 5, undefined, undefined, undefined, options);
const found = () => result.findings.map(f => `${f.title} @ ${new URL(f.url).pathname}`).sort();

beforeAll(async () => {
  lab = await startLab();
  result = await ActiveScannerEngine.analyze(await crawl(), lab.origin + '/', 'FULL_TARGET', [], { includePost: true });
}, 30_000);
afterAll(() => lab.close());

describe('active scan against the vulnerable lab', () => {
  it('finds every planted flaw and nothing on the safe pages', () => {
    expect(found()).toEqual([
      'CORS Allows Any Origin with Credentials @ /api',
      'Open Redirect @ /go',
      'Path Traversal / Local File Read @ /read',
      'Reflected Cross-Site Scripting (XSS) @ /comment',
      'Reflected Cross-Site Scripting (XSS) @ /search',
      'SQL Injection (error-based) @ /item',
      'Sensitive File Exposed: /.env @ /.env',
      'Server-Side Template Injection @ /render'
    ]);
  });

  it('keeps secrets out of evidence', () => {
    expect(result.findings.some(f => f.evidence?.includes('rahasia'))).toBe(false);
  });

  it('never requests logout or delete links, or submits a password form', () => {
    expect(lab.hits.filter(h => /logout|delete|password/.test(h.url))).toEqual([]);
    expect(result.coverage.skipped.map(s => new URL(s.url).pathname)).toEqual(
      expect.arrayContaining(['/logout', '/item/delete', '/password'])
    );
  });

  it('sends no POST unless enabled', async () => {
    const endpoints = await crawl();
    lab.hits.length = 0;
    await ActiveScannerEngine.analyze(endpoints, lab.origin + '/', 'FULL_TARGET', []);
    expect(lab.hits.some(h => h.method === 'POST')).toBe(false);
  });

  it('sends nothing outside the scope', async () => {
    lab.hits.length = 0;
    const out = await ActiveScannerEngine.analyze(
      [{ url: lab.origin + '/search', method: 'GET', source: 't', params: [{ name: 'q', value: 'a', in: 'query' }] }],
      lab.origin + '/', 'STRICT_SCOPE', [{ type: 'IN_SCOPE', pattern: 'elsewhere.invalid' }]
    );
    expect(lab.hits).toEqual([]);
    expect(out.coverage.requests).toBe(0);
  });

  it('retests for real: still present, then fixed', async () => {
    const xss = result.findings.find(f => f.url.endsWith('/search'))!;
    // Retest data comes back from the database as JSON.
    const run = () => retest(JSON.parse(JSON.stringify(xss.retest)), xss.title, lab.origin + '/', 'FULL_TARGET', []);
    expect((await run()).status).toBe('STILL_PRESENT');
    lab.state.fixed = true;
    expect((await run()).status).toBe('FIXED');
    lab.state.fixed = false;
  });

  it('does not claim "fixed" for a logged-in finding when there is no session', async () => {
    const xss = result.findings.find(f => f.url.endsWith('/search'))!;
    const info = { ...xss.retest!, authenticated: true };
    expect((await retest(info, xss.title, lab.origin + '/', 'FULL_TARGET', [])).status).toBeNull();
  });

  it('reaches pages behind a login when a session is supplied', async () => {
    const session = { authenticated: true, headers: async () => ({ Cookie: 'sid=ok' }) };
    const paths = (await crawl('/private', { session })).map(e => e.url);
    expect(paths).toContain(lab.origin + '/search');
  });

  const get = (path: string, name?: string, value = 'a') => ({
    url: lab.origin + path, method: 'GET', source: 't', params: name ? [{ name, value, in: 'query' as const }] : []
  });
  const scan = async (endpoints: any[], options = {}) =>
    (await ActiveScannerEngine.analyze(endpoints, lab.origin + '/', 'FULL_TARGET', [], options)).findings
      .map(f => f.title).filter(t => !t.startsWith('Sensitive'));

  it('finds command injection, time-based SQL injection, SSRF and header injection', async () => {
    expect((await scan([get('/ping', 'host'), get('/blind', 'id', '1'), get('/fetch', 'url'), get('/redirect-header', 'lang')])).sort()).toEqual([
      'HTTP Header Injection (CRLF)',
      'OS Command Injection',
      'SQL Injection (time-based)',
      'Server-Side Request Forgery (SSRF)'
    ]);
  }, 60_000);

  it('checks access control with two accounts, without flagging per-user data', async () => {
    const account = (name: string) => ({ authenticated: true, headers: async () => ({ Cookie: `user=${name}` }) });
    const endpoints = [get('/api/orders/7'), get('/api/account/me'), get('/api/users')];
    expect((await scan(endpoints, { session: account('a'), secondSession: account('b') })).sort()).toEqual([
      'Possible IDOR (Broken Object Access)',
      'Possible Missing Authentication'
    ]);
    expect(await scan([get('/api/users')])).toEqual([]); // nothing to compare without a login
  });

  it('flags POST forms without a CSRF token and exposed stack traces', async () => {
    expect(csrfFindings(await crawl()).map(f => new URL(f.url).pathname)).toContain('/comment');
    const page = { headers: {}, status: 500, data: 'Traceback (most recent call last):' };
    expect(PassiveScanner.analyze(page as any, lab.origin + '/error').findings.map(f => f.title)).toContain('Error Details Exposed');
  });

  it('tests imported OpenAPI endpoints', async () => {
    const [endpoint] = OpenApiParser.parse(JSON.stringify({
      openapi: '3.0.0',
      paths: { '/item': { get: { parameters: [{ name: 'id', in: 'query', schema: { type: 'integer' } }] } } }
    }));
    const out = await ActiveScannerEngine.analyze(
      [{ ...endpoint, url: lab.origin + endpoint.url }], lab.origin + '/', 'FULL_TARGET', []
    );
    expect(out.findings.map(f => f.title)).toContain('SQL Injection (error-based)');
  });
});
