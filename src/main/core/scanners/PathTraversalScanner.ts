import { IActiveScanner, paramFinding } from './IActiveScanner';

const NAMES = /file|path|page|doc|template|include|dir|folder|img|image|lang|locale|view|download|theme|attachment|name/i;
const UP = 8;
const PAYLOADS = [
  '../'.repeat(UP) + 'etc/passwd',
  '....//'.repeat(UP) + 'etc/passwd',
  '/etc/passwd',
  '..\\'.repeat(UP) + 'windows\\win.ini'
];
const PROOF = /root:[^:\n]*:0:0:|; for 16-bit app support/i;

export const PathTraversalScanner: IActiveScanner = {
  getName: () => 'Path Traversal',
  level: 'param',
  async scan(endpoint, client, param) {
    if (!NAMES.test(param!.name) && !/[/\\]|\.\w{2,5}$/.test(param!.value)) return [];
    const base = await client.send(endpoint);
    if (PROOF.test(base.body)) return [];
    for (const payload of PAYLOADS) {
      const response = await client.send(endpoint, param, payload);
      const match = response.body.match(PROOF);
      if (!match) continue;
      return [paramFinding(endpoint, param!, payload, response, match[0], {
        title: 'Path Traversal / Local File Read',
        severity: 'HIGH',
        confidence: 'CERTAIN',
        description: 'This parameter can read files outside the intended folder; the response contains a known operating system file.',
        remediation: 'Map user input to an allowlist of files, or resolve the final path and reject it when it leaves the intended folder.'
      })];
    }
    return [];
  }
};
