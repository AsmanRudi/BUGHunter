import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Crawler } from './Crawler';
import axios from 'axios';

vi.mock('axios');

describe('Crawler', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('should crawl URLs asynchronously and respect max depth', async () => {
    (axios.get as any).mockImplementation(async (url: string) => {
      if (url === 'https://example.com') {
        return { status: 200, data: '<a href="/page1">Page 1</a>' };
      }
      if (url === 'https://example.com/page1') {
        return { status: 200, data: '<a href="/page2">Page 2</a>' };
      }
      if (url === 'https://example.com/page2') {
        return { status: 200, data: '<a href="/page3">Page 3</a>' };
      }
      return { status: 404, data: '' };
    });

    // maxDepth = 1, so it should fetch root, find page1, fetch page1, find page2.
    // It should not fetch page2 because depth limit prevents queuing page2.
    const results = await Crawler.crawl('https://example.com', 'FULL_TARGET', [], 1, 10);
    
    expect(axios.get).toHaveBeenCalledTimes(2);
    expect(results.some(r => r.url === 'https://example.com/page2')).toBe(true);
    expect(results.some(r => r.url === 'https://example.com/page3')).toBe(false);
  });

  it('should abort crawl if AbortSignal is triggered', async () => {
    (axios.get as any).mockImplementation(async (url: string) => {
      await new Promise(r => setTimeout(r, 100)); // slow response
      return { status: 200, data: '<a href="/page1">Page 1</a>' };
    });

    const controller = new AbortController();
    
    // Start crawl but abort immediately
    const crawlPromise = Crawler.crawl('https://example.com', 'FULL_TARGET', [], 2, 10, 5, controller.signal);
    controller.abort();
    
    const results = await crawlPromise;
    // Should be empty or very few because it was aborted immediately
    expect(results.length).toBe(0);
  });
});
