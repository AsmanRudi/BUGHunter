import { describe, it, expect } from 'vitest';
import { ScopeEngine, ScopeRule } from './ScopeEngine';

describe('ScopeEngine', () => {
  it('should allow exact match IN_SCOPE rule', () => {
    const rules: ScopeRule[] = [{ type: 'IN_SCOPE', pattern: 'example.com' }];
    expect(ScopeEngine.isUrlInScope('https://example.com', rules)).toBe(true);
    expect(ScopeEngine.isUrlInScope('http://example.com', rules)).toBe(true);
    expect(ScopeEngine.isUrlInScope('https://api.example.com', rules)).toBe(false);
  });

  it('should allow wildcard match IN_SCOPE rule', () => {
    const rules: ScopeRule[] = [{ type: 'IN_SCOPE', pattern: '*.example.com' }];
    expect(ScopeEngine.isUrlInScope('https://example.com', rules)).toBe(true);
    expect(ScopeEngine.isUrlInScope('https://api.example.com', rules)).toBe(true);
    expect(ScopeEngine.isUrlInScope('https://v1.api.example.com', rules)).toBe(true);
    expect(ScopeEngine.isUrlInScope('https://example.org', rules)).toBe(false);
  });

  it('should respect OUT_OF_SCOPE rules overriding IN_SCOPE', () => {
    const rules: ScopeRule[] = [
      { type: 'IN_SCOPE', pattern: '*.example.com' },
      { type: 'OUT_OF_SCOPE', pattern: 'admin.example.com' }
    ];
    expect(ScopeEngine.isUrlInScope('https://api.example.com', rules)).toBe(true);
    expect(ScopeEngine.isUrlInScope('https://admin.example.com', rules)).toBe(false);
    expect(ScopeEngine.isUrlInScope('https://admin.example.com/login', rules)).toBe(false);
  });

  it('should match specific paths', () => {
    const rules: ScopeRule[] = [
      { type: 'IN_SCOPE', pattern: 'example.com/api' },
    ];
    expect(ScopeEngine.isUrlInScope('https://example.com/api/users', rules)).toBe(true);
    expect(ScopeEngine.isUrlInScope('https://example.com/about', rules)).toBe(false);
  });

  it('should default deny unknown URLs', () => {
    const rules: ScopeRule[] = [{ type: 'IN_SCOPE', pattern: 'example.com' }];
    expect(ScopeEngine.isUrlInScope('https://malicious.com', rules)).toBe(false);
    expect(ScopeEngine.isUrlInScope('https://example.com.malicious.com', rules)).toBe(false);
  });
});
