import { AnalyzerFinding } from './HeaderAnalyzer';

export class TlsAnalyzer {
  public static analyze(cert: any): AnalyzerFinding[] {
    const findings: AnalyzerFinding[] = [];
    if (!cert || Object.keys(cert).length === 0) return findings;

    // Check expiration
    const validTo = new Date(cert.valid_to);
    if (validTo < new Date()) {
      findings.push({
        title: 'Expired TLS Certificate',
        severity: 'HIGH',
        confidence: 'CERTAIN',
        status: 'CONFIRMED',
        description: `The TLS certificate expired on ${cert.valid_to}.`,
        remediation: 'Renew the TLS certificate with a trusted Certificate Authority.',
        evidence: `Valid to: ${cert.valid_to}`
      });
    }

    // Check for self-signed or internal CA
    if (cert.issuer && cert.subject && cert.issuer.CN === cert.subject.CN) {
      findings.push({
        title: 'Self-Signed TLS Certificate',
        severity: 'INFORMATIONAL',
        confidence: 'CERTAIN',
        status: 'CONFIRMED',
        description: 'The certificate is self-signed. This is common in lab environments but insecure for production.',
        remediation: 'Replace the self-signed certificate with one issued by a trusted CA for production environments.',
        evidence: `Issuer CN: ${cert.issuer.CN}`
      });
    }

    return findings;
  }
}
