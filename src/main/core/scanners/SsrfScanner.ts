import { IActiveScanner, excerpt, paramFinding } from './IActiveScanner';

// shortcut: in-band only (the response must show the fetched content); blind SSRF needs a public callback server.
const PROBES = [
  { payload: 'file:///etc/passwd', proof: /root:[^:\n]*:0:0:/ },
  { payload: 'http://169.254.169.254/latest/meta-data/', proof: /ami-id[\s\S]{0,200}instance-id/ }
];
const NAMES = /url|uri|src|source|link|host|domain|fetch|proxy|feed|callback|webhook|endpoint|image|avatar/i;

export const SsrfScanner: IActiveScanner = {
  getName: () => 'Server-Side Request Forgery',
  level: 'param',
  async scan(endpoint, client, param) {
    if (!NAMES.test(param!.name) && !/^https?:\/\//i.test(param!.value)) return [];
    const base = await client.send(endpoint);
    for (const { payload, proof } of PROBES) {
      if (proof.test(base.body)) continue;
      const response = await client.send(endpoint, param, payload);
      const match = response.body.match(proof);
      if (!match) continue;
      return [paramFinding(endpoint, param!, payload, response, excerpt(response.body, match[0]), {
        title: 'Server-Side Request Forgery (SSRF)',
        severity: 'CRITICAL',
        confidence: 'CERTAIN',
        description: 'The server fetches an address taken from this parameter and returns its content, exposing internal services or local files.',
        remediation: 'Allow only expected hosts and the http/https schemes, resolve the address, and block private and link-local ranges.'
      })];
    }
    return [];
  }
};
