import type { PrismaClient as PrismaClientType } from '../../../prisma/generated/client';
import * as path from 'path';
import { app } from 'electron';

// Resolve the path dynamically to avoid TypeScript outDir relative path issues
const prismaClientPath = path.join(app.getAppPath(), 'prisma', 'generated', 'client');
const { PrismaClient } = require(prismaClientPath);

// In production, Prisma native binaries are unpacked outside ASAR.
// We must point PRISMA_QUERY_ENGINE_LIBRARY to the unpacked location.
if (app.isPackaged) {
  const unpackedRoot = path.join(
    process.resourcesPath,
    'app.asar.unpacked',
    'prisma',
    'generated',
    'client'
  );
  process.env.PRISMA_QUERY_ENGINE_LIBRARY = path.join(
    unpackedRoot,
    'query_engine-windows.dll.node'
  );

  // Point the database to a writable user-data directory
  const dbPath = path.join(app.getPath('userData'), 'database.db');
  // Format the URL properly for Windows (forward slashes)
  const formattedDbPath = dbPath.replace(/\\/g, '/');
  process.env.DATABASE_URL = `file:///${formattedDbPath}`;
}

export const db: PrismaClientType = new PrismaClient();
