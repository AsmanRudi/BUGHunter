import { describe, expect, it } from 'vitest';
import { AxiosResponse } from 'axios';
import { PassiveScanner } from './PassiveScanner';

describe('PassiveScanner', () => {
  it('should attach endpoint evidence and redact query values', () => {
    const response = {
      status: 200,
      headers: {},
      data: ''
    } as AxiosResponse;

    const result = PassiveScanner.analyze(
      response,
      'http://example.test/account?token=secret&id=42'
    );

    expect(result.findings.some(finding => finding.title === 'Missing Strict-Transport-Security Header')).toBe(false);
    expect(result.findings.length).toBeGreaterThan(0);
    expect(result.findings[0].url).toBe('http://example.test/account?token=%5BREDACTED%5D&id=%5BREDACTED%5D');
    expect(result.findings[0].evidence).toContain('HTTP status: 200');
    expect(result.findings[0].evidence).not.toContain('secret');
    expect(result.findings[0].evidence).not.toContain('42');

    const httpsResult = PassiveScanner.analyze(response, 'https://example.test/account');
    expect(httpsResult.findings.some(finding => finding.title === 'Missing Strict-Transport-Security Header')).toBe(true);
  });
});
