import { IPassiveAnalyzer } from '../PassiveScanner';
import { AnalyzerFinding } from './HeaderAnalyzer';
import { AxiosResponse } from 'axios';
import { URL } from 'url';

export class CorsAnalyzer implements IPassiveAnalyzer {
  analyze(response: Pick<AxiosResponse, 'headers'>, _targetUrl: URL): AnalyzerFinding[] {
    const findings: AnalyzerFinding[] = [];
    const headers = response.headers;
    if (!headers) return findings;

    const allowOrigin = this.getHeader(headers, 'access-control-allow-origin');
    const allowCredentials = this.getHeader(headers, 'access-control-allow-credentials');

    if (allowOrigin === '*' && allowCredentials === 'true') {
      findings.push({
        title: 'Invalid CORS Credentials/Wildcard Combination',
        severity: 'INFORMATIONAL',
        confidence: 'FIRM',
        status: 'POTENTIAL',
        description: 'The response combines Access-Control-Allow-Origin: * with Access-Control-Allow-Credentials: true. Browsers reject wildcard origins for credentialed CORS responses, so this combination alone does not demonstrate cross-origin data access.',
        remediation: 'If credentialed cross-origin access is required, return an explicitly allowlisted origin and set Vary: Origin.',
        evidence: `Access-Control-Allow-Origin: *\nAccess-Control-Allow-Credentials: true`
      });
    }

    return findings;
  }

  private getHeader(headers: any, name: string): string | undefined {
    if (!headers) return undefined;
    const value = headers[name];
    if (Array.isArray(value)) return value[0]?.toLowerCase();
    return typeof value === 'string' ? value.toLowerCase() : undefined;
  }
}
