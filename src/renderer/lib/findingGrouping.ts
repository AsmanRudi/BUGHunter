export interface GroupableFinding {
  id: string;
  targetId: string;
  title: string;
  severity: string;
  status: string;
  description: string;
  remediation?: string | null;
}

export interface FindingGroup<T extends GroupableFinding> {
  key: string;
  findings: T[];
}

export function groupFindings<T extends GroupableFinding>(findings: T[]): FindingGroup<T>[] {
  const grouped = new Map<string, T[]>();

  for (const finding of findings) {
    const key = JSON.stringify([
      finding.targetId,
      finding.title,
      finding.severity,
      finding.status,
      finding.description,
      finding.remediation || ''
    ]);
    const group = grouped.get(key);
    if (group) {
      group.push(finding);
    } else {
      grouped.set(key, [finding]);
    }
  }

  return Array.from(grouped, ([key, groupedFindings]) => ({
    key,
    findings: groupedFindings
  }));
}
