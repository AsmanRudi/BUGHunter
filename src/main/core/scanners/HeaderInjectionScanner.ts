import { IActiveScanner, paramFinding } from './IActiveScanner';

export const HeaderInjectionScanner: IActiveScanner = {
  getName: () => 'HTTP Header Injection',
  level: 'param',
  async scan(endpoint, client, param) {
    if (param!.in === 'path') return [];
    const payload = `${param!.value}\r\nX-Bughunter-Test: injected`;
    const response = await client.send(endpoint, param, payload);
    if (response.headers['x-bughunter-test'] !== 'injected') return [];
    return [paramFinding(endpoint, param!, JSON.stringify(payload), response, 'Response header X-Bughunter-Test was created by the input', {
      title: 'HTTP Header Injection (CRLF)',
      severity: 'HIGH',
      confidence: 'CERTAIN',
      description: 'Line breaks in this parameter create new response headers, which allows cookie injection and response splitting.',
      remediation: 'Remove CR and LF from any value placed in a response header.'
    })];
  }
};
