export interface AnalyzerFinding {
  title: string;
  severity: 'INFORMATIONAL' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  confidence: 'CERTAIN' | 'FIRM' | 'TENTATIVE';
  status: 'POTENTIAL' | 'CONFIRMED' | 'FALSE_POSITIVE' | 'ACCEPTED' | 'RESOLVED';
  description: string;
  remediation?: string;
  evidence?: string;
}

export class HeaderAnalyzer {
  public static analyze(headers: Record<string, string | string[] | undefined>): AnalyzerFinding[] {
    const findings: AnalyzerFinding[] = [];
    const getHeader = (name: string) => {
      const key = Object.keys(headers).find(k => k.toLowerCase() === name.toLowerCase());
      return key ? headers[key] : undefined;
    };

    if (!getHeader('Strict-Transport-Security')) {
      findings.push({
        title: 'Missing Strict-Transport-Security Header',
        severity: 'LOW',
        confidence: 'CERTAIN',
        status: 'CONFIRMED',
        description: 'The server did not return a Strict-Transport-Security (HSTS) header. This leaves the application vulnerable to downgrade attacks.',
        remediation: 'Set the Strict-Transport-Security header on the server with an appropriate max-age value.',
      });
    }

    if (!getHeader('Content-Security-Policy')) {
      findings.push({
        title: 'Missing Content-Security-Policy',
        severity: 'LOW',
        confidence: 'CERTAIN',
        status: 'POTENTIAL',
        description: 'No Content-Security-Policy header was found. CSP helps prevent XSS and data injection attacks.',
        remediation: 'Implement a strong Content-Security-Policy restricting execution of untrusted scripts.',
      });
    }

    if (!getHeader('X-Content-Type-Options')) {
      findings.push({
        title: 'Missing X-Content-Type-Options',
        severity: 'INFORMATIONAL',
        confidence: 'CERTAIN',
        status: 'CONFIRMED',
        description: 'The X-Content-Type-Options header should be set to "nosniff" to prevent MIME sniffing.',
        remediation: 'Add the X-Content-Type-Options: nosniff header to all responses.',
      });
    }

    const xFrameOptions = getHeader('X-Frame-Options');
    if (!xFrameOptions && !getHeader('Content-Security-Policy')) {
       findings.push({
        title: 'Missing Clickjacking Protection',
        severity: 'LOW',
        confidence: 'CERTAIN',
        status: 'POTENTIAL',
        description: 'Neither X-Frame-Options nor a CSP frame-ancestors directive was found.',
        remediation: 'Implement X-Frame-Options: DENY or use CSP frame-ancestors to prevent framing.',
      });
    }

    const serverHeader = getHeader('Server');
    if (serverHeader) {
      findings.push({
        title: 'Server Header Disclosure',
        severity: 'INFORMATIONAL',
        confidence: 'CERTAIN',
        status: 'CONFIRMED',
        description: 'The Server header is present, which might disclose the server software version and help attackers find specific exploits.',
        remediation: 'Configure the web server to remove or obfuscate the Server header.',
        evidence: `Server: ${serverHeader}`
      });
    }

    const xPoweredBy = getHeader('X-Powered-By');
    if (xPoweredBy) {
       findings.push({
        title: 'X-Powered-By Disclosure',
        severity: 'INFORMATIONAL',
        confidence: 'CERTAIN',
        status: 'CONFIRMED',
        description: 'The X-Powered-By header is present, disclosing the underlying framework or technology stack.',
        remediation: 'Disable the X-Powered-By header in the application framework settings.',
        evidence: `X-Powered-By: ${xPoweredBy}`
      });
    }

    const acao = getHeader('Access-Control-Allow-Origin');
    if (acao === '*') {
      findings.push({
        title: 'Overly Permissive CORS (Access-Control-Allow-Origin: *)',
        severity: 'MEDIUM',
        confidence: 'FIRM',
        status: 'POTENTIAL',
        description: 'The CORS policy allows any origin to access the resource, which can lead to data leakage if sensitive endpoints are exposed without credentials.',
        remediation: 'Configure CORS to only trust specific, necessary origins. Avoid using a wildcard (*).',
        evidence: 'Access-Control-Allow-Origin: *'
      });
    }

    if (!getHeader('Permissions-Policy')) {
      findings.push({
        title: 'Missing Permissions-Policy Header',
        severity: 'INFORMATIONAL',
        confidence: 'CERTAIN',
        status: 'POTENTIAL',
        description: 'The Permissions-Policy header is missing. It helps control which browser features and APIs can be used in the document.',
        remediation: 'Implement a Permissions-Policy header to restrict powerful browser features like camera and microphone.',
      });
    }

    return findings;
  }
}
