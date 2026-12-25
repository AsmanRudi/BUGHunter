import { describe, expect, it } from 'vitest';
import { CorsAnalyzer } from './CorsAnalyzer';

describe('CorsAnalyzer', () => {
  const analyzer = new CorsAnalyzer();

  it('should not report a wildcard origin alone as a vulnerability', () => {
    const response = {
      headers: { 'access-control-allow-origin': '*' }
    };

    expect(analyzer.analyze(response, new URL('https://example.test'))).toEqual([]);
  });

  it('should describe wildcard credentials as an invalid configuration, not confirmed access', () => {
    const response = {
      headers: {
        'access-control-allow-origin': '*',
        'access-control-allow-credentials': 'true'
      }
    };

    const findings = analyzer.analyze(response, new URL('https://example.test'));

    expect(findings).toHaveLength(1);
    expect(findings[0].severity).toBe('INFORMATIONAL');
    expect(findings[0].status).toBe('POTENTIAL');
    expect(findings[0].description).toContain('does not demonstrate cross-origin data access');
  });
});
