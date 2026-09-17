import { describe, it, expect } from 'vitest';
import { ActiveScannerEngine } from './ActiveScannerEngine';
import { DiscoveredEndpoint } from './Crawler';
import { ScopeRule } from './ScopeEngine';

describe('ActiveScannerEngine', () => {
  it('should run mock scanner and discover mock findings on in-scope endpoints', async () => {
    const endpoints: DiscoveredEndpoint[] = [
      { url: 'https://example.com/api?test=true', method: 'GET', source: 'Crawler' }
    ];
    
    const rules: ScopeRule[] = [];
    const findings = await ActiveScannerEngine.analyze(
      endpoints,
      'https://example.com',
      'FULL_TARGET',
      rules
    );

    expect(findings.length).toBe(1);
    expect(findings[0].title).toContain('Mock Finding');
  });

  it('should block out-of-scope endpoints from being scanned', async () => {
    const endpoints: DiscoveredEndpoint[] = [
      // Out of scope (evil.com)
      { url: 'https://evil.com/api?test=true', method: 'GET', source: 'Crawler' },
      // In scope
      { url: 'https://example.com/api?test=true', method: 'GET', source: 'Crawler' }
    ];
    
    const rules: ScopeRule[] = [];
    const findings = await ActiveScannerEngine.analyze(
      endpoints,
      'https://example.com',
      'FULL_TARGET',
      rules
    );

    // Should only have 1 finding from example.com, evil.com is blocked by TargetGuard
    expect(findings.length).toBe(1);
    expect(findings[0].url).toBe('https://example.com/api?test=true');
  });
});
