import { describe, expect, it } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { addMissingColumns } from './addMissingColumns';

describe('addMissingColumns', () => {
  it('adds the new columns once and keeps existing rows', async () => {
    const sqlite = new DatabaseSync(':memory:');
    sqlite.exec('CREATE TABLE "Scan" (id TEXT); CREATE TABLE "Finding" (id TEXT); CREATE TABLE "Endpoint" (id TEXT); INSERT INTO "Finding" VALUES (\'old\')');
    const db = {
      $queryRawUnsafe: async (sql: string) => sqlite.prepare(sql).all(),
      $executeRawUnsafe: async (sql: string) => sqlite.exec(sql)
    };
    await addMissingColumns(db);
    await addMissingColumns(db);
    expect(sqlite.prepare('SELECT * FROM "Finding"').all()).toEqual([{ id: 'old', retest: null }]);
  });
});
