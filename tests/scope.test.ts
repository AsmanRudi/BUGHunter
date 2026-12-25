import { describe, it, expect } from 'vitest';
import { ScopeEngine, ScopeRule } from '../src/main/core/ScopeEngine';
import { TargetEngine } from '../src/main/core/TargetEngine';
import { URL } from 'url';

describe('ScopeEngine - Scan Mode Tests', () => {

  describe('isSameOrigin', () => {
    it('should return true for identical origins', () => {
      const urlA = new URL('https://target.com');
      const urlB = new URL('https://target.com/login');
      expect(TargetEngine.isSameOrigin(urlA, urlB)).toBe(true);
    });

    it('should return true for identical origins with query and fragments', () => {
      const urlA = new URL('https://target.com/api');
      const urlB = new URL('https://target.com/api/users?id=1#profile');
      expect(TargetEngine.isSameOrigin(urlA, urlB)).toBe(true);
    });

    it('should return false for different hostnames', () => {
      const urlA = new URL('https://target.com');
      const urlB = new URL('https://other.com');
      expect(TargetEngine.isSameOrigin(urlA, urlB)).toBe(false);
    });

    it('should return false for subdomains', () => {
      const urlA = new URL('https://target.com');
      const urlB = new URL('https://api.target.com');
      expect(TargetEngine.isSameOrigin(urlA, urlB)).toBe(false);
    });

    it('should return false for different protocols', () => {
      const urlA = new URL('https://target.com');
      const urlB = new URL('http://target.com');
      expect(TargetEngine.isSameOrigin(urlA, urlB)).toBe(false);
    });

    it('should return false for different ports', () => {
      const urlA = new URL('https://target.com:8080');
      const urlB = new URL('https://target.com');
      expect(TargetEngine.isSameOrigin(urlA, urlB)).toBe(false);
    });

    it('should prevent hostname spoofing (suffix attack)', () => {
      const urlA = new URL('https://target.com');
      const urlB = new URL('https://target.com.evil.com');
      expect(TargetEngine.isSameOrigin(urlA, urlB)).toBe(false);
    });
    
    it('should prevent hostname spoofing (prefix attack)', () => {
      const urlA = new URL('https://target.com');
      const urlB = new URL('https://evil-target.com');
      expect(TargetEngine.isSameOrigin(urlA, urlB)).toBe(false);
    });
  });

  describe('isAllowedTarget (Guard)', () => {
    const rootUrl = 'https://target.example.com';
    const strictRules: ScopeRule[] = [
      { type: 'IN_SCOPE', pattern: 'target.example.com' },
      { type: 'IN_SCOPE', pattern: '*.allowed.com' }
    ];

    describe('FULL_TARGET Mode', () => {
      it('should allow same-origin paths', () => {
        expect(ScopeEngine.isAllowedTarget('https://target.example.com/login', rootUrl, 'FULL_TARGET', strictRules)).toBe(true);
      });

      it('should allow same-origin with query', () => {
        expect(ScopeEngine.isAllowedTarget('https://target.example.com/api?user=1', rootUrl, 'FULL_TARGET', strictRules)).toBe(true);
      });

      it('should block external links', () => {
        expect(ScopeEngine.isAllowedTarget('https://google.com', rootUrl, 'FULL_TARGET', strictRules)).toBe(false);
      });

      it('should block rules that are in strict list if they are cross-origin', () => {
        // Even though *.allowed.com is in strictRules, FULL_TARGET ignores it and binds strictly to rootUrl's origin
        expect(ScopeEngine.isAllowedTarget('https://api.allowed.com/test', rootUrl, 'FULL_TARGET', strictRules)).toBe(false);
      });
    });

    describe('STRICT_SCOPE Mode', () => {
      it('should allow urls matching rules', () => {
        expect(ScopeEngine.isAllowedTarget('https://target.example.com/login', rootUrl, 'STRICT_SCOPE', strictRules)).toBe(true);
        expect(ScopeEngine.isAllowedTarget('https://sub.allowed.com/api', rootUrl, 'STRICT_SCOPE', strictRules)).toBe(true);
      });

      it('should block urls not matching rules', () => {
        expect(ScopeEngine.isAllowedTarget('https://google.com', rootUrl, 'STRICT_SCOPE', strictRules)).toBe(false);
        expect(ScopeEngine.isAllowedTarget('https://target.example.com.evil.com', rootUrl, 'STRICT_SCOPE', strictRules)).toBe(false);
      });
    });
  });
});
