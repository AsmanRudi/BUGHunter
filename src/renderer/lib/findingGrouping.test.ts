import { describe, expect, it } from 'vitest';
import { groupFindings } from './findingGrouping';

describe('groupFindings', () => {
  it('should group the same issue on different endpoints for one target', () => {
    const grouped = groupFindings([
      {
        id: 'one',
        targetId: 'target-a',
        title: 'Server Header Disclosure',
        severity: 'INFORMATIONAL',
        status: 'CONFIRMED',
        description: 'Version disclosed.',
        evidence: 'URL: https://example.test/'
      },
      {
        id: 'two',
        targetId: 'target-a',
        title: 'Server Header Disclosure',
        severity: 'INFORMATIONAL',
        status: 'CONFIRMED',
        description: 'Version disclosed.',
        evidence: 'URL: https://example.test/partner'
      }
    ]);

    expect(grouped).toHaveLength(1);
    expect(grouped[0].findings.map(finding => finding.id)).toEqual(['one', 'two']);
  });

  it('should keep findings from different targets or statuses separate', () => {
    const grouped = groupFindings([
      {
        id: 'open',
        targetId: 'target-a',
        title: 'Header missing',
        severity: 'LOW',
        status: 'OPEN',
        description: 'Header missing.'
      },
      {
        id: 'other-target',
        targetId: 'target-b',
        title: 'Header missing',
        severity: 'LOW',
        status: 'OPEN',
        description: 'Header missing.'
      },
      {
        id: 'resolved',
        targetId: 'target-a',
        title: 'Header missing',
        severity: 'LOW',
        status: 'RESOLVED',
        description: 'Header missing.'
      }
    ]);

    expect(grouped).toHaveLength(3);
  });
});
