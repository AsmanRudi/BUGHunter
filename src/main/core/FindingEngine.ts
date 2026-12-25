import * as crypto from 'crypto';
import type { DiscoveredEndpoint, EndpointParam } from './endpoints';

/** What is needed to run the same active check again. */
export interface RetestInfo {
  scanner: string; // 'passive' or an active scanner name
  url: string;
  endpoint: DiscoveredEndpoint;
  param?: EndpointParam;
  authenticated: boolean;
  secondAccount?: boolean;
}

export interface StandardFinding {
  title: string;
  severity: string;
  confidence: string;
  status: string;
  description: string;
  remediation?: string;
  evidence?: string;
  url: string;
  method?: string;
  parameter?: string;
  fingerprintScope?: 'TARGET' | 'ENDPOINT';
  retest?: RetestInfo;
}

export class FindingEngine {
  /**
   * Generates a unique fingerprint for a finding.
   * If method or parameter are missing, they default to empty strings to still produce a unique hash for the URL/title combo.
   */
  public static generateFingerprint(finding: StandardFinding): string {
    let path = '';
    try {
      // Normalize URL to only include path (without host/origin to avoid duplicate fingerprints for localhost vs 127.0.0.1 if we wanted that, 
      // but usually we include hostname. Let's include hostname+path but discard random query vals for the hash if needed.
      // For now, full exact URL without fragments).
      const parsedUrl = new URL(finding.url);
      path = finding.fingerprintScope === 'TARGET'
        ? parsedUrl.origin
        : parsedUrl.origin + parsedUrl.pathname;
    } catch (e) {
      path = finding.url;
    }

    const method = (finding.method || 'GET').toUpperCase();
    const parameter = finding.parameter || 'NONE';
    
    const rawString = `${finding.title}|${finding.severity}|${path}|${method}|${parameter}`;
    return crypto.createHash('sha256').update(rawString).digest('hex');
  }

  /**
   * Merges a new finding into an existing finding map based on its fingerprint.
   * Updates evidence if it's new.
   */
  public static mergeFinding(uniqueFindings: Map<string, StandardFinding>, newFinding: StandardFinding) {
    const fingerprint = this.generateFingerprint(newFinding);
    
    if (uniqueFindings.has(fingerprint)) {
      const existing = uniqueFindings.get(fingerprint)!;
      // Append evidence if it is substantially different (basic check to avoid huge strings)
      if (newFinding.evidence && !existing.evidence?.includes(newFinding.evidence)) {
        existing.evidence = (existing.evidence || '') + '\n---\n' + newFinding.evidence;
      }
    } else {
      uniqueFindings.set(fingerprint, newFinding);
    }
  }
}
