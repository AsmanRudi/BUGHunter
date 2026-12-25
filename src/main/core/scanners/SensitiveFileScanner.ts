import { IActiveScanner } from './IActiveScanner';

// Each file needs a content signature: many apps answer 200 with their home page for any path.
const SQL_DUMP = /CREATE TABLE|INSERT INTO|-- (?:MySQL|MariaDB|PostgreSQL)/;
const FILES: { path: string; signature: RegExp; severity: string; html?: boolean }[] = [
  { path: '/.env', signature: /^[A-Z][A-Z0-9_]{2,}[ \t]*=/m, severity: 'HIGH' },
  { path: '/.git/HEAD', signature: /^(?:ref: refs\/|[0-9a-f]{40}\s*$)/, severity: 'HIGH' },
  { path: '/backup.sql', signature: SQL_DUMP, severity: 'HIGH' },
  { path: '/dump.sql', signature: SQL_DUMP, severity: 'HIGH' },
  { path: '/database.sql', signature: SQL_DUMP, severity: 'HIGH' },
  { path: '/phpinfo.php', signature: /<title>[^<]*phpinfo\(\)/i, severity: 'MEDIUM', html: true },
  { path: '/server-status', signature: /Apache Server Status/, severity: 'MEDIUM', html: true }
];

export const SensitiveFileScanner: IActiveScanner = {
  getName: () => 'Sensitive Files',
  level: 'target',
  async scan(endpoint, client) {
    const findings = [];
    for (const file of FILES) {
      const url = new URL(file.path, endpoint.url).href;
      if (!client.isAllowed(url)) continue;
      const response = await client.send({ url, method: 'GET', source: 'Sensitive Files' });
      const isHtml = /^\s*</.test(response.body);
      if (response.status !== 200 || (isHtml && !file.html) || !file.signature.test(response.body)) continue;
      findings.push({
        title: `Sensitive File Exposed: ${file.path}`,
        severity: file.severity,
        confidence: 'CERTAIN',
        status: 'POTENTIAL',
        description: `${file.path} is publicly readable. It can reveal credentials, source code, data or server details.`,
        remediation: 'Remove the file from the web root or block access to it, then rotate any secrets it contains.',
        url,
        method: 'GET',
        evidence: `URL: ${url}\nHTTP status: 200\nProof: content matches the expected file format (content not stored because it may hold secrets)`
      });
    }
    return findings;
  }
};
