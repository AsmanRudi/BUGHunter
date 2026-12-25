import { describe, it, expect } from 'vitest';
import { BenchmarkEngine } from './BenchmarkEngine';

describe('BenchmarkEngine', () => {
  it('should track execution time of an async function', async () => {
    const { result, durationMs } = await BenchmarkEngine.trackTime('Test Delay', async () => {
      await new Promise(r => setTimeout(r, 50));
      return 'done';
    });
    
    expect(result).toBe('done');
    expect(durationMs).toBeGreaterThanOrEqual(45);
  });

  it('should measure memory footprint', async () => {
    const result = await BenchmarkEngine.footprint('Test Footprint', async () => {
      // Allocate some memory
      const arr = new Array(100000).fill('test data');
      return arr.length;
    });
    
    expect(result).toBe(100000);
  });

  it('should not report fabricated OWASP accuracy scores', async () => {
    await expect(BenchmarkEngine.runOwaspBenchmark('http://localhost:8080/owasp-benchmark'))
      .rejects.toThrow('OWASP Benchmark belum terintegrasi');
  });
});
