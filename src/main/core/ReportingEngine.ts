import { db } from '../db/db';

export class ReportingEngine {
  public static async generateMarkdownReport(projectId: string): Promise<string> {
    const project = await db.project.findUnique({
      where: { id: projectId },
      include: {
        assets: {
          include: {
            targets: {
              include: {
                endpoints: true,
                technologies: true,
                scans: {
                  include: { findings: true }
                }
              }
            }
          }
        },
        scope: { include: { rules: true } }
      }
    });

    if (!project) {
      throw new Error('Project not found');
    }

    let report = `# Laporan Penilaian Keamanan: ${project.name}\n\n`;
    report += `**Tanggal:** ${new Date().toLocaleDateString()}\n`;
    report += `**Deskripsi:** ${project.description || 'Tidak ada'}\n\n`;
    report += `---\n\n`;

    report += `## 1. Ringkasan Eksekutif\n\n`;
    report += `Laporan ini menguraikan temuan keamanan dan intelijen aset yang dikumpulkan untuk proyek ${project.name}.\n\n`;

    // Aggregate targets and findings
    const allTargets = project.assets.flatMap(a => a.targets);
    const allFindings: any[] = [];
    allTargets.forEach(target => {
      target.scans.forEach(scan => {
        allFindings.push(...scan.findings);
      });
    });

    const highCount = allFindings.filter(f => f.severity === 'HIGH' || f.severity === 'CRITICAL').length;
    const medCount = allFindings.filter(f => f.severity === 'MEDIUM').length;
    const lowCount = allFindings.filter(f => f.severity === 'LOW').length;
    const infoCount = allFindings.filter(f => f.severity === 'INFORMATIONAL').length;

    report += `- **Risiko Kritis/Tinggi:** ${highCount}\n`;
    report += `- **Risiko Menengah:** ${medCount}\n`;
    report += `- **Risiko Rendah:** ${lowCount}\n`;
    report += `- **Informasional:** ${infoCount}\n\n`;
    
    report += `---\n\n`;

    report += `## 2. Detail Temuan Kerentanan\n\n`;
    if (allFindings.length === 0) {
      report += `Tidak ada temuan yang teridentifikasi.\n\n`;
    } else {
      allFindings.sort((a, b) => {
        const severityScores: Record<string, number> = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1, INFORMATIONAL: 0 };
        return (severityScores[b.severity] || 0) - (severityScores[a.severity] || 0);
      });

      allFindings.forEach((finding, index) => {
        report += `### 2.${index + 1}. ${finding.title}\n\n`;
        report += `- **Tingkat Keparahan:** ${finding.severity}\n`;
        report += `- **Tanggal Ditemukan:** ${new Date(finding.createdAt).toLocaleString()}\n\n`;
        report += `**Deskripsi:**\n${finding.description}\n\n`;
        if (finding.evidence) {
          report += `**Bukti (Evidence):**\n\`\`\`\n${finding.evidence.replace(/```/g, "'''")}\n\`\`\`\n\n`;
        }
      });
    }

    report += `---\n\n`;

    report += `## 3. Lampiran: Intelijen Aset\n\n`;
    allTargets.forEach(target => {
      report += `### Target: ${target.url}\n\n`;
      
      if (target.technologies.length > 0) {
        report += `**Teknologi yang Teridentifikasi:**\n`;
        target.technologies.forEach(tech => {
          report += `- ${tech.name} (Tingkat Keyakinan: ${tech.confidence})\n`;
        });
        report += `\n`;
      }

      if (target.endpoints.length > 0) {
        report += `**Titik Akhir yang Ditemukan (Endpoints):**\n`;
        target.endpoints.forEach(ep => {
          report += `- \`${ep.method}\` ${ep.url} (Sumber: ${ep.source})\n`;
        });
        report += `\n`;
      }
    });

    return report;
  }
}
