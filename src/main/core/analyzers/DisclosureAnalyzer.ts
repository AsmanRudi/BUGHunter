import { AxiosResponse } from 'axios';
import type { AnalyzerFinding } from './HeaderAnalyzer';

const CHECKS = [
  {
    title: 'Directory Listing Enabled',
    pattern: /<title>Index of \/[^<]*<\/title>/i,
    remediation: 'Disable automatic directory listing on the web server.'
  },
  {
    title: 'Error Details Exposed',
    pattern: /Traceback \(most recent call last\)|<b>(?:Fatal error|Warning)<\/b>:.{0,300}on line <b>\d+|java\.lang\.\w+Exception|\n\s+at [\w.<>\[\] ]+\((?:[^()\n]+):\d+:\d+\)/,
    remediation: 'Show a generic error page and keep stack traces in server logs only.'
  }
];

export class DisclosureAnalyzer {
  analyze(response: Pick<AxiosResponse, 'data'>): AnalyzerFinding[] {
    const body = typeof response.data === 'string' ? response.data : '';
    return CHECKS.filter(check => check.pattern.test(body)).map(check => ({
      title: check.title,
      severity: 'LOW',
      confidence: 'FIRM',
      status: 'POTENTIAL',
      description: 'The response reveals internal details that help an attacker plan further attacks.',
      remediation: check.remediation,
      evidence: body.match(check.pattern)![0].trim().slice(0, 200)
    }));
  }
}
