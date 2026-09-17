import { AnalyzerFinding } from './HeaderAnalyzer';

export class CookieAnalyzer {
  public static analyze(setCookieHeaders: string[] | undefined): AnalyzerFinding[] {
    const findings: AnalyzerFinding[] = [];
    if (!setCookieHeaders || setCookieHeaders.length === 0) return findings;

    for (const cookie of setCookieHeaders) {
      const parts = cookie.split(';').map(p => p.trim().toLowerCase());
      const cookieName = cookie.split('=')[0];

      if (!parts.includes('secure')) {
        findings.push({
          title: 'Cookie Missing Secure Attribute',
          severity: 'LOW',
          confidence: 'CERTAIN',
          status: 'CONFIRMED',
          description: 'The cookie is missing the Secure attribute, meaning it could be transmitted over unencrypted HTTP.',
          remediation: 'Add the Secure flag to the Set-Cookie header.',
          evidence: cookieName,
        });
      }

      if (!parts.includes('httponly')) {
        findings.push({
          title: 'Cookie Missing HttpOnly Attribute',
          severity: 'LOW',
          confidence: 'CERTAIN',
          status: 'POTENTIAL',
          description: 'The cookie is missing HttpOnly, which means it can be accessed by client-side scripts, increasing the risk of XSS theft.',
          remediation: 'Add the HttpOnly flag to the Set-Cookie header for session and sensitive cookies.',
          evidence: cookieName,
        });
      }

      const hasSameSite = parts.some(p => p.startsWith('samesite='));
      if (!hasSameSite || parts.includes('samesite=none')) {
        findings.push({
          title: 'Cookie Missing SameSite Protection',
          severity: 'INFORMATIONAL',
          confidence: 'CERTAIN',
          status: 'POTENTIAL',
          description: 'The cookie lacks a restrictive SameSite attribute, which can expose the application to CSRF attacks.',
          remediation: 'Set SameSite=Lax or SameSite=Strict to protect against cross-site request forgery.',
          evidence: cookieName,
        });
      }

      if (cookieName.startsWith('__host-') && !parts.includes('path=/')) {
        findings.push({
          title: 'Invalid __Host- Cookie Prefix',
          severity: 'MEDIUM',
          confidence: 'CERTAIN',
          status: 'CONFIRMED',
          description: 'Cookies with the __Host- prefix must have Path=/ set.',
          remediation: 'Ensure the Path=/ directive is included when setting cookies with the __Host- prefix.',
          evidence: cookie,
        });
      }
    }

    return findings;
  }
}
