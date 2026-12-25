import { ipcMain } from 'electron';
import { db } from '../db/db';
import { activeSession } from './authHandlers';
import { LicenseEngine } from '../core/LicenseEngine';

export function registerProjectHandlers() {
  ipcMain.handle('get-organizations', async () => {
    let whereClause = {};
    if (activeSession && (activeSession.role === 'ANALYST' || activeSession.role === 'VIEWER')) {
      whereClause = {
        users: { some: { userId: activeSession.id } }
      };
    }

    return await db.organization.findMany({
      where: whereClause,
      include: {
        projects: {
          include: {
            assets: { include: { targets: true } },
            scope: { include: { rules: true } }
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
  });

  ipcMain.handle('create-organization', async (_, data: { name: string; description?: string }) => {
    return await db.organization.create({ data });
  });

  ipcMain.handle('delete-organization', async (_, id: string) => {
    return await db.organization.delete({ where: { id } });
  });

  ipcMain.handle('create-asset', async (_, data: { projectId: string; name: string; type?: string; environment?: string }) => {
    return await db.asset.create({ data });
  });

  ipcMain.handle('delete-asset', async (_, id: string) => {
    return await db.asset.delete({ where: { id } });
  });

  ipcMain.handle('get-projects', async () => {
    return await db.project.findMany({
      include: { assets: { include: { targets: true } }, scope: { include: { rules: true } } },
      orderBy: { createdAt: 'desc' }
    });
  });

  ipcMain.handle('create-project', async (_, data: { organizationId: string; name: string; description?: string }) => {
    if (!(await LicenseEngine.canCreateProject())) {
      throw new Error('Batas lisensi FREE: maksimal 2 proyek.');
    }
    return await db.project.create({
      data: {
        organizationId: data.organizationId,
        name: data.name,
        description: data.description,
        scope: { create: {} }
      },
      include: { scope: true }
    });
  });

  ipcMain.handle('create-target', async (_, data: { assetId: string; url: string }) => {
    let hostname = '';
    let protocol = 'http:';
    let port = 80;
    try {
      const parsed = new URL(data.url);
      hostname = parsed.hostname;
      protocol = parsed.protocol;
      port = parsed.port ? parseInt(parsed.port) : (protocol === 'https:' ? 443 : 80);
    } catch { /* ignore */ }

    return await db.target.create({
      data: {
        assetId: data.assetId,
        url: data.url,
        hostname,
        protocol,
        port
      }
    });
  });

  ipcMain.handle('add-scope-rule', async (_, data: { scopeId: string; type: string; pattern: string }) => {
    return await db.scopeRule.create({
      data: {
        scopeId: data.scopeId,
        type: data.type,
        pattern: data.pattern
      }
    });
  });

  ipcMain.handle('delete-scope-rule', async (_, id: string) => {
    return await db.scopeRule.delete({ where: { id } });
  });

  ipcMain.handle('delete-project', async (_, id: string) => {
    return await db.project.delete({ where: { id } });
  });

  ipcMain.handle('update-project-mode', async (_, data: { projectId: string; scanMode: string }) => {
    return await db.project.update({
      where: { id: data.projectId },
      data: { scanMode: data.scanMode }
    });
  });

  ipcMain.handle('delete-target', async (_, id: string) => {
    return await db.target.delete({ where: { id } });
  });
}
