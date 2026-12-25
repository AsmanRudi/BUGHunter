import { IActiveScanner, excerpt, paramFinding } from './IActiveScanner';
import { delayedBy } from './timing';
import { DiscoveredEndpoint, EndpointParam } from '../endpoints';
import { ProbeClient } from '../ProbeClient';

const REMEDIATION = 'Use parameterized queries (prepared statements) for every database call, and do not show database errors to users.';

// {s} is the delay in seconds. Each only adds a condition or a wait; none changes data.
const DELAYS = [
  "' AND SLEEP({s})-- -",
  ' AND SLEEP({s})',
  "' AND 1=(SELECT 1 FROM pg_sleep({s}))-- -",
  "';WAITFOR DELAY '0:0:{s}'-- -"
];

async function timeBased(endpoint: DiscoveredEndpoint, client: ProbeClient, param: EndpointParam) {
  const hit = await delayedBy(endpoint, client, param, DELAYS);
  if (!hit) return [];
  return [paramFinding(endpoint, param, hit.payload, hit.response, hit.proof, {
    title: 'SQL Injection (time-based)',
    severity: 'CRITICAL',
    confidence: 'FIRM',
    description: 'The response time follows a database delay placed in this parameter, which indicates that input is executed as part of a query.',
    remediation: REMEDIATION
  })];
}

const DB_ERRORS = [
  /You have an error in your SQL syntax/i,
  /Warning: (?:mysqli?|pg|sqlite)_\w+/i,
  /SQLSTATE\[\w+\]/,
  /unclosed quotation mark after the character string/i,
  /quoted string not properly terminated/i,
  /unterminated quoted string at or near/i,
  /syntax error at or near "/i,
  /SQLITE_ERROR|SQLite3?::(?:SQL)?Exception|sqlite3\.OperationalError/i,
  /unrecognized token: "/i,
  /ORA-\d{5}/,
  /(?:PSQLException|SQLSyntaxErrorException|SqlException)/
];

// [always true, always false]: numeric, quoted, and LIKE '%...%' contexts.
const BOOLEAN_PAIRS = [
  [' AND 7=7', ' AND 7=8'],
  ["' AND '7'='7", "' AND '7'='8"],
  ["%' AND '7%'='7", "%' AND '7%'='8"]
];

const decode = (s: string) =>
  s.replace(/&#0?39;|&#x27;|&apos;/gi, "'").replace(/&quot;|&#34;/gi, '"').replace(/&amp;/gi, '&');

/** Undoes reflection of the payload, so only a change in the results themselves counts. */
const normalize = (body: string, payload: string, original: string) =>
  decode(body)
    .split(payload).join(original)
    .split(encodeURIComponent(payload)).join(encodeURIComponent(original))
    .split(new URLSearchParams([['', payload]]).toString().slice(1)).join(encodeURIComponent(original));

export const SqlInjectionScanner: IActiveScanner = {
  getName: () => 'SQL Injection',
  level: 'param',
  async scan(endpoint, client, param) {
    const original = param!.value;
    const remediation = REMEDIATION;
    const base = await client.send(endpoint);

    for (const quote of ["'", '"']) {
      const payload = original + quote;
      const response = await client.send(endpoint, param, payload);
      const pattern = DB_ERRORS.find(re => re.test(response.body) && !re.test(base.body));
      if (pattern) {
        return [paramFinding(endpoint, param!, payload, response, excerpt(response.body, response.body.match(pattern)![0]), {
          title: 'SQL Injection (error-based)',
          severity: 'CRITICAL',
          confidence: 'FIRM',
          description: 'A single quote in this parameter triggers a database error that is absent from the normal response, which indicates that input is concatenated into an SQL query.',
          remediation
        })];
      }
    }

    const baseBody = decode(base.body);
    // Same request, different answer: the page is dynamic and comparing responses would be guesswork.
    const again = await client.send(endpoint);
    if (base.status >= 400 || decode(again.body) !== baseBody) return timeBased(endpoint, client, param!);

    for (const [yes, no] of BOOLEAN_PAIRS) {
      const matchesBase = async (suffix: string) => {
        const response = await client.send(endpoint, param, original + suffix);
        return { response, same: response.status === base.status && normalize(response.body, original + suffix, original) === baseBody };
      };
      if (!(await matchesBase(yes)).same) continue;
      const falseResult = await matchesBase(no);
      if (falseResult.same) continue;
      // Repeat both to rule out a one-off change.
      if (!(await matchesBase(yes)).same || (await matchesBase(no)).same) continue;
      return [paramFinding(endpoint, param!, original + no, falseResult.response,
        `Condition "${yes.trim()}" returns the normal page; "${no.trim()}" returns a different one (repeated twice).`, {
          title: 'SQL Injection (boolean-based)',
          severity: 'CRITICAL',
          confidence: 'FIRM',
          description: 'The page changes according to an SQL condition added to this parameter, which indicates that input is executed as part of a query.',
          remediation
        })];
    }
    return timeBased(endpoint, client, param!);
  }
};
