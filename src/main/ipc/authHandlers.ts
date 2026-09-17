import { ipcMain } from 'electron';
import { db } from '../db/db';
import * as crypto from 'crypto';

// Basic scrypt-based password hashing for local security
function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derivedKey}`;
}

function verifyPassword(password: string, hash: string): boolean {
  const [salt, key] = hash.split(':');
  if (!salt || !key) return false;
  const keyBuffer = Buffer.from(key, 'hex');
  const derivedKey = crypto.scryptSync(password, salt, 64);
  return crypto.timingSafeEqual(keyBuffer, derivedKey);
}

export let activeSession: { id: string, username: string, role: string } | null = null;

export function registerAuthHandlers() {
  ipcMain.handle('login', async (_, username: string, password: string) => {
    try {
      const usersCount = await db.user.count();
      
      // If no users exist, create the default OWNER automatically
      if (usersCount === 0) {
        if (username !== 'admin' || password !== 'admin') {
          return { success: false, reason: 'Sistem baru. Gunakan admin/admin untuk masuk pertama kali.' };
        }
        const user = await db.user.create({
          data: {
            username: 'admin',
            password: hashPassword('admin'),
            role: 'OWNER'
          }
        });
        activeSession = { id: user.id, username: user.username, role: user.role };
        return { success: true, user: activeSession };
      }

      const user = await db.user.findUnique({ where: { username } });
      if (!user) {
        return { success: false, reason: 'Username atau password salah.' };
      }

      if (verifyPassword(password, user.password)) {
        activeSession = { id: user.id, username: user.username, role: user.role };
        return { success: true, user: activeSession };
      } else {
        return { success: false, reason: 'Username atau password salah.' };
      }
    } catch (e: any) {
      console.error('Login error:', e);
      return { success: false, reason: e.message };
    }
  });

  ipcMain.handle('get-users', async () => {
    const users = await db.user.findMany({
      select: { id: true, username: true, role: true, createdAt: true },
      orderBy: { createdAt: 'asc' }
    });
    return { success: true, users };
  });

  ipcMain.handle('create-user', async (_, username: string, password: string, role: string) => {
    try {
      const user = await db.user.create({
        data: {
          username,
          password: hashPassword(password),
          role
        }
      });
      return { success: true, user: { id: user.id, username: user.username, role: user.role } };
    } catch (e: any) {
      return { success: false, reason: e.message };
    }
  });

  ipcMain.handle('delete-user', async (_, id: string) => {
    try {
      const user = await db.user.findUnique({ where: { id } });
      if (user?.role === 'OWNER') {
        const ownerCount = await db.user.count({ where: { role: 'OWNER' } });
        if (ownerCount <= 1) {
          return { success: false, reason: 'Tidak dapat menghapus OWNER terakhir.' };
        }
      }
      
      await db.user.delete({ where: { id } });
      return { success: true };
    } catch (e: any) {
      return { success: false, reason: e.message };
    }
  });

  ipcMain.handle('logout', async () => {
    activeSession = null;
    return { success: true };
  });

  // Assignments
  ipcMain.handle('get-assignments', async (_, userId: string) => {
    const orgs = await db.userOrganization.findMany({
      where: { userId },
      include: { organization: true }
    });
    return { success: true, assignments: orgs };
  });

  ipcMain.handle('assign-user', async (_, userId: string, organizationId: string) => {
    try {
      await db.userOrganization.create({
        data: { userId, organizationId }
      });
      return { success: true };
    } catch (e: any) {
      return { success: false, reason: e.message };
    }
  });

  ipcMain.handle('unassign-user', async (_, userId: string, organizationId: string) => {
    try {
      await db.userOrganization.delete({
        where: { userId_organizationId: { userId, organizationId } }
      });
      return { success: true };
    } catch (e: any) {
      return { success: false, reason: e.message };
    }
  });
}
