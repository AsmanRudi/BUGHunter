import { beforeEach, describe, expect, it, vi } from 'vitest';
import axios from 'axios';
import { HttpEngine } from './HttpEngine';

vi.mock('axios');

describe('HttpEngine', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('should pass each fetched in-scope page through passive analysis', async () => {
    (axios.get as any).mockImplementation(async (url: string) => {
      if (url === 'http://example.test') {
        return {
          status: 200,
          headers: {
            'strict-transport-security': 'max-age=31536000',
            'content-security-policy': "default-src 'self'",
            'x-content-type-options': 'nosniff',
            'x-frame-options': 'DENY',
            'permissions-policy': 'camera=()'
          },
          data: '<a href="/page1">Page 1</a>'
        };
      }

      return {
        status: 200,
        headers: { server: 'Example' },
        data: '<html></html>'
      };
    });

    const result = await new HttpEngine('project-id', 'FULL_TARGET', [])
      .scanTarget('http://example.test');

    expect(axios.get).toHaveBeenCalledTimes(2);
    expect(result.endpoints.some(endpoint => endpoint.url === 'http://example.test/page1')).toBe(true);
    expect(result.findings.length).toBeGreaterThan(0);
    expect(result.findings.every(finding => finding.url === 'http://example.test/page1')).toBe(true);
    expect(result.findings.every(finding => finding.evidence?.includes('URL: http://example.test/page1'))).toBe(true);
  });
});
