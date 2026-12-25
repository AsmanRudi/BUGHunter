import { describe, expect, it } from 'vitest';
import { HeaderAnalyzer } from './HeaderAnalyzer';

describe('HeaderAnalyzer', () => {
  it('should not report a server product name without a disclosed version', () => {
    const findings = HeaderAnalyzer.analyze({ server: 'nginx' }, true);

    expect(findings.some(finding => finding.title === 'Server Header Disclosure')).toBe(false);
  });

  it('should report a server version disclosure when the response exposes one', () => {
    const findings = HeaderAnalyzer.analyze({ server: 'nginx/1.26.3' }, true);

    expect(findings.some(finding => finding.title === 'Server Header Disclosure')).toBe(true);
  });
});
