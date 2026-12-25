import { IActiveScanner, excerpt, paramFinding } from './IActiveScanner';
import { delayedBy } from './timing';

// The shell must compute the number: it never appears in the payload itself.
const ECHO = [';echo $((1337*7331))', '|echo $((1337*7331))', '& set /a 1337*7331'];
const RESULT = '9801547';
// Windows `ping -n N` waits N-1 seconds.
const DELAYS = [';sleep {s}', '|sleep {s}', '& ping -n {n} 127.0.0.1'];

export const CommandInjectionScanner: IActiveScanner = {
  getName: () => 'OS Command Injection',
  level: 'param',
  async scan(endpoint, client, param) {
    const details = {
      title: 'OS Command Injection',
      severity: 'CRITICAL',
      description: 'Input from this parameter is executed by the server operating system, which gives an attacker control of the server.',
      remediation: 'Do not build shell commands from input. Call programs with an argument array and validate values against an allowlist.'
    };
    for (const suffix of ECHO) {
      const response = await client.send(endpoint, param, param!.value + suffix);
      if (!response.body.includes(RESULT)) continue;
      if ((await client.send(endpoint)).body.includes(RESULT)) break;
      return [paramFinding(endpoint, param!, param!.value + suffix, response, excerpt(response.body, RESULT), { ...details, confidence: 'CERTAIN' })];
    }
    const hit = await delayedBy(endpoint, client, param!, DELAYS);
    return hit ? [paramFinding(endpoint, param!, hit.payload, hit.response, hit.proof, { ...details, confidence: 'FIRM' })] : [];
  }
};
