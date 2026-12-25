import { randomInt } from 'crypto';
import { IActiveScanner } from './IActiveScanner';
import { buildRequest } from '../endpoints';

// Runs only with "Jalankan JavaScript": proof is that the injected code actually executed in a browser.
export const DomXssScanner: IActiveScanner = {
  getName: () => 'DOM XSS',
  level: 'endpoint',
  async scan(endpoint, client) {
    const query = (endpoint.params || []).filter(p => p.in === 'query');
    for (const param of [...query, undefined]) {
      const flag = `bhx${randomInt(1e8, 1e9)}`;
      const payload = `<img src=x onerror="window.${flag}=1">`;
      const url = param ? buildRequest(endpoint, param, payload).url : `${buildRequest(endpoint).url}#${payload}`;
      if ((await client.execute(url, `window.${flag} === 1`)) !== true) continue;
      const where = param ? `Parameter: ${param.name} (query)` : 'Input: URL fragment (#)';
      return [{
        title: 'Cross-Site Scripting executed in the browser (DOM XSS)',
        severity: 'HIGH',
        confidence: 'CERTAIN',
        status: 'POTENTIAL',
        description: 'JavaScript placed in the URL ran in a real browser. An attacker can act as a victim who opens a crafted link.',
        remediation: 'Do not pass URL data to innerHTML, document.write, eval or similar; use textContent or a sanitizer.',
        url: endpoint.url,
        method: endpoint.method,
        parameter: param?.name ?? '#fragment',
        evidence: `URL: ${endpoint.url}\n${where}\nPayload: ${payload}\nProof: the injected handler executed`
      }];
    }
    return [];
  }
};
