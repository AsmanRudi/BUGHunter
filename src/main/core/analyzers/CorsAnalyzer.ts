import { IPassiveAnalyzer } from '../PassiveScanner';
import { AnalyzerFinding } from './HeaderAnalyzer';
import { AxiosResponse } from 'axios';
import { URL } from 'url';

export class CorsAnalyzer implements IPassiveAnalyzer {
  analyze(response: AxiosResponse, targetUrl: URL): AnalyzerFinding[] {
    const findings: AnalyzerFinding[] = [];
    const headers = response.headers;
    if (!headers) return findings;

    const allowOrigin = this.getHeader(headers, 'access-control-allow-origin');
    const allowCredentials = this.getHeader(headers, 'access-control-allow-credentials');

    if (allowOrigin === '*' && allowCredentials === 'true') {
      findings.push({
        title: 'Insecure CORS Configuration',
        severity: 'HIGH',
        confidence: 'CERTAIN',
        status: 'POTENTIAL',
        description: 'The server returns Access-Control-Allow-Origin: * along with Access-Control-Allow-Credentials: true. This is extremely dangerous as it allows any origin to make authenticated cross-origin requests.',
        remediation: 'Restrict Access-Control-Allow-Origin to specific trusted domains. Never use the wildcard (*) if Access-Control-Allow-Credentials is true.',
        evidence: `Access-Control-Allow-Origin: *\nAccess-Control-Allow-Credentials: true`
      });
    } else if (allowOrigin === '*') {
      findings.push({
        title: 'Permissive CORS Configuration',
        severity: 'LOW',
        confidence: 'FIRM',
        status: 'POTENTIAL',
        description: 'The server returns Access-Control-Allow-Origin: *. While not inherently vulnerable unless sensitive data or state-changing actions are exposed, it allows any website to read responses from this endpoint.',
        remediation: 'Consider restricting CORS to trusted domains only, especially if this endpoint handles sensitive information.',
        evidence: `Access-Control-Allow-Origin: *`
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
