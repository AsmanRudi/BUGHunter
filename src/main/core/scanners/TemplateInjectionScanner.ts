import { IActiveScanner, excerpt, paramFinding } from './IActiveScanner';

const [A, B] = [1337, 7331];
const RESULTS = [String(A * B), (A * B).toLocaleString('en-US')];

export const TemplateInjectionScanner: IActiveScanner = {
  getName: () => 'Server-Side Template Injection',
  level: 'param',
  async scan(endpoint, client, param) {
    for (const payload of [`{{${A}*${B}}}`, `\${${A}*${B}}`, `<%= ${A}*${B} %>`]) {
      const response = await client.send(endpoint, param, payload);
      const result = RESULTS.find(r => response.body.includes(r));
      if (!result) continue;
      const base = await client.send(endpoint);
      if (base.body.includes(result)) return [];
      return [paramFinding(endpoint, param!, payload, response, excerpt(response.body, result), {
        title: 'Server-Side Template Injection',
        severity: 'CRITICAL',
        confidence: 'CERTAIN',
        description: `The server evaluated a template expression from this parameter and returned its result (${result}). This often leads to code execution on the server.`,
        remediation: 'Never build templates from user input; pass input to a fixed template as data.'
      })];
    }
    return [];
  }
};
