import { describe, it, expect } from 'vitest';
import { FindingEngine, StandardFinding } from './FindingEngine';

describe('FindingEngine', () => {
  it('should generate different fingerprints for different URLs', () => {
    const finding1: StandardFinding = {
      title: 'XSS',
      severity: 'HIGH',
      confidence: 'CERTAIN',
      status: 'POTENTIAL',
      description: '',
      url: 'https://example.com/login'
    };

    const finding2: StandardFinding = {
      ...finding1,
      url: 'https://example.com/search'
    };

    const hash1 = FindingEngine.generateFingerprint(finding1);
    const hash2 = FindingEngine.generateFingerprint(finding2);

    expect(hash1).not.toBe(hash2);
  });

  it('should group target-wide passive findings across endpoint paths', () => {
    const finding: StandardFinding = {
      title: 'Missing X-Content-Type-Options',
      severity: 'INFORMATIONAL',
      confidence: 'CERTAIN',
      status: 'CONFIRMED',
      description: '',
      url: 'https://example.com/partner',
      fingerprintScope: 'TARGET'
    };

    const otherPath = {
      ...finding,
      url: 'https://example.com/'
    };

    expect(FindingEngine.generateFingerprint(finding))
      .toBe(FindingEngine.generateFingerprint(otherPath));
  });

  it('should generate different fingerprints for different parameters', () => {
    const finding1: StandardFinding = {
      title: 'XSS',
      severity: 'HIGH',
      confidence: 'CERTAIN',
      status: 'POTENTIAL',
      description: '',
      url: 'https://example.com/login',
      parameter: 'user'
    };

    const finding2: StandardFinding = {
      ...finding1,
      parameter: 'password'
    };

    const hash1 = FindingEngine.generateFingerprint(finding1);
    const hash2 = FindingEngine.generateFingerprint(finding2);

    expect(hash1).not.toBe(hash2);
  });

  it('should merge findings with same fingerprint and append evidence', () => {
    const map = new Map<string, StandardFinding>();
    
    const finding1: StandardFinding = {
      title: 'XSS',
      severity: 'HIGH',
      confidence: 'CERTAIN',
      status: 'POTENTIAL',
      description: '',
      url: 'https://example.com/login',
      evidence: 'Payload: <script>alert(1)</script>'
    };

    const finding2: StandardFinding = {
      ...finding1,
      evidence: 'Payload: <script>alert(2)</script>'
    };

    FindingEngine.mergeFinding(map, finding1);
    FindingEngine.mergeFinding(map, finding2);

    expect(map.size).toBe(1);
    const merged = Array.from(map.values())[0];
    expect(merged.evidence).toContain('<script>alert(1)</script>');
    expect(merged.evidence).toContain('<script>alert(2)</script>');
  });
});
