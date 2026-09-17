import { describe, it, expect } from 'vitest';
import { TargetEngine } from './TargetEngine';

describe('TargetEngine', () => {
  describe('normalizeTargetUrl & validateTargetUrl', () => {
    it('should parse standard http and https URLs', () => {
      const url = TargetEngine.normalizeTargetUrl('https://example.com/path');
      expect(url).toBeDefined();
      expect(url?.hostname).toBe('example.com');
      expect(url?.protocol).toBe('https:');
    });

    it('should prepend https if no protocol is given', () => {
      const url = TargetEngine.normalizeTargetUrl('example.com/test');
      expect(url?.protocol).toBe('https:');
      expect(url?.hostname).toBe('example.com');
    });

    it('should strip whitespaces', () => {
      const url = TargetEngine.normalizeTargetUrl('  https://example.com  ');
      expect(url?.hostname).toBe('example.com');
    });

    it('should reject invalid pseudo-protocols like javascript:', () => {
      expect(TargetEngine.normalizeTargetUrl('javascript:alert(1)')).toBeNull();
      expect(TargetEngine.normalizeTargetUrl('data:text/html,<html>')).toBeNull();
      expect(TargetEngine.normalizeTargetUrl('file:///etc/passwd')).toBeNull();
    });

    it('should reject control characters', () => {
      expect(TargetEngine.normalizeTargetUrl('https://example.com/\x00')).toBeNull();
    });
  });

  describe('isSameOrigin', () => {
    it('should correctly identify same origin', () => {
      const urlA = TargetEngine.normalizeTargetUrl('https://example.com/path1')!;
      const urlB = TargetEngine.normalizeTargetUrl('https://example.com/path2?query=1')!;
      expect(TargetEngine.isSameOrigin(urlA, urlB)).toBe(true);
    });

    it('should reject different protocols', () => {
      const urlA = TargetEngine.normalizeTargetUrl('http://example.com')!;
      const urlB = TargetEngine.normalizeTargetUrl('https://example.com')!;
      expect(TargetEngine.isSameOrigin(urlA, urlB)).toBe(false);
    });

    it('should reject different ports', () => {
      const urlA = TargetEngine.normalizeTargetUrl('https://example.com')!;
      const urlB = TargetEngine.normalizeTargetUrl('https://example.com:8443')!;
      expect(TargetEngine.isSameOrigin(urlA, urlB)).toBe(false);
    });

    it('should reject different subdomains', () => {
      const urlA = TargetEngine.normalizeTargetUrl('https://api.example.com')!;
      const urlB = TargetEngine.normalizeTargetUrl('https://example.com')!;
      expect(TargetEngine.isSameOrigin(urlA, urlB)).toBe(false);
    });
  });

  describe('getTargetOrigin', () => {
    it('should return clean origin', () => {
      const url = TargetEngine.normalizeTargetUrl('https://example.com:8080/path/to/thing?foo=bar#hash')!;
      expect(TargetEngine.getTargetOrigin(url)).toBe('https://example.com:8080');
    });
  });
});
