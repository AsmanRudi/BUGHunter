import { ipcMain } from 'electron';
import { db } from '../db/db';

export function registerDashboardHandlers() {
  ipcMain.handle('get-dashboard-metrics', async () => {
    const totalProjects = await db.project.count();
    const totalTargets = await db.target.count();
    const totalScans = await db.scan.count();
    const totalEndpoints = await db.endpoint.count();
    
    // Group findings by severity
    const findingsBySeverity = await db.finding.groupBy({
      by: ['severity'],
      _count: { severity: true }
    });

    // Recent Scans
    const recentScans = await db.scan.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: { target: { select: { url: true } } }
    });

    return {
      totalProjects,
      totalTargets,
      totalScans,
      totalEndpoints,
      findingsBySeverity,
      recentScans
    };
  });
}
