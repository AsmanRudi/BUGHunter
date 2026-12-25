import { IActiveScanner } from './IActiveScanner';

const ORIGIN = 'https://bughunter.invalid';

export const CorsScanner: IActiveScanner = {
  getName: () => 'CORS Origin Reflection',
  level: 'endpoint',
  async scan(endpoint, client) {
    const response = await client.send(endpoint, undefined, undefined, { Origin: ORIGIN });
    const allowOrigin = response.headers['access-control-allow-origin'];
    const credentials = String(response.headers['access-control-allow-credentials']).toLowerCase();
    if (allowOrigin !== ORIGIN || credentials !== 'true') return [];
    return [{
      title: 'CORS Allows Any Origin with Credentials',
      severity: 'MEDIUM',
      confidence: 'FIRM',
      status: 'POTENTIAL',
      description: 'The server accepts an arbitrary Origin and allows credentials, so another website may read this response as the logged-in user when the session cookie is sent cross-site.',
      remediation: 'Compare Origin with an exact allowlist and send Vary: Origin.',
      url: endpoint.url,
      method: endpoint.method,
      fingerprintScope: 'TARGET',
      evidence: [
        `URL: ${endpoint.url}`,
        `Request header: Origin: ${ORIGIN}`,
        `HTTP status: ${response.status}`,
        `Access-Control-Allow-Origin: ${allowOrigin}`,
        'Access-Control-Allow-Credentials: true'
      ].join('\n')
    }];
  }
};
