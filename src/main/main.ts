import { app, BrowserWindow, ipcMain, session } from 'electron';
import * as path from 'path';

const isDev = process.env.NODE_ENV === 'development';

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, '../preload/preload.js'),
      contextIsolation: true,
      nodeIntegration: false, // Security Boundary
      sandbox: true // Electron Hardening (Phase 10)
    },
    title: 'BugHunter Local Pro',
  });

    if (isDev) {
      mainWindow.loadURL('http://localhost:5173');
      mainWindow.webContents.openDevTools();
    } else {
      mainWindow.loadFile(path.join(__dirname, '../../renderer/index.html'));
    }

    // Phase 12: Electron Hardening

    // 1. Enforce strict Content-Security-Policy (CSP)
    session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
      callback({
        responseHeaders: {
          ...details.responseHeaders,
          'Content-Security-Policy': [
            "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' http://localhost:5173 ws://localhost:5173;"
          ]
        }
      });
    });

    // 2. Block external navigation strictly
    mainWindow.webContents.on('will-navigate', (event, url) => {
      const parsedUrl = new URL(url);
      if (parsedUrl.protocol !== 'file:' && !(isDev && parsedUrl.hostname === 'localhost')) {
        event.preventDefault();
        console.warn(`[SECURITY] Blocked unauthorized external navigation to: ${url}`);
      }
    });

    // 3. Block creation of new windows (prevent target="_blank" attacks)
    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
      console.warn(`[SECURITY] Blocked attempt to open new window for: ${url}`);
      return { action: 'deny' };
    });
}

import { registerProjectHandlers } from './ipc/projectHandlers';
import { registerScannerHandlers } from './ipc/scannerHandlers';
import { registerSettingsHandlers } from './ipc/settingsHandlers';
import { registerDashboardHandlers } from './ipc/dashboardHandlers';
import { registerFindingsHandlers } from './ipc/findingsHandlers';
import { registerReportHandlers } from './ipc/reportHandlers';
import { registerAuthHandlers } from './ipc/authHandlers';
import { registerAiHandlers } from './ipc/aiHandlers';
import { registerLicenseHandlers } from './ipc/licenseHandlers';
import { registerBenchmarkHandlers } from './ipc/benchmarkHandlers';
import { db } from './db/db';
import { addMissingColumns } from './db/addMissingColumns';

import * as fs from 'fs';

async function runMigrations() {
  try {
    if (app.isPackaged) {
      const dbPath = path.join(app.getPath('userData'), 'database.db');
      if (!fs.existsSync(dbPath)) {
        const sourceDb = path.join(process.resourcesPath, 'data', 'database.db');
        if (fs.existsSync(sourceDb)) {
          fs.copyFileSync(sourceDb, dbPath);
          console.log('[DB] Copied initial database to userData.');
        } else {
          console.warn('[DB] Source database not found in resources.');
        }
      }
    }
    
    // Use $queryRaw to test the database connection
    await db.$queryRaw`SELECT 1`;
    await addMissingColumns(db);
    console.log('[DB] Database connection successful.');
  } catch (err) {
    console.error('[DB] Failed to connect to database:', err);
  }
}

app.whenReady().then(async () => {
  await runMigrations();
  registerAuthHandlers();
  registerAiHandlers();
  registerLicenseHandlers();
  registerBenchmarkHandlers();
  registerProjectHandlers();
  registerScannerHandlers();
  registerSettingsHandlers();
  registerDashboardHandlers();
  registerFindingsHandlers();
  registerReportHandlers();
  createWindow();

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit();
});

// Example IPC handler for the React UI to ping the main process
ipcMain.handle('ping', () => 'pong from main process');
