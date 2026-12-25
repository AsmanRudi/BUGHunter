// Databases created by earlier versions lack these columns. Adding a nullable column keeps all existing rows.
const COLUMNS = [
  ['Scan', 'summary'],
  ['Finding', 'retest'],
  ['Endpoint', 'params']
];

export async function addMissingColumns(db: {
  $queryRawUnsafe: (sql: string) => PromiseLike<any>;
  $executeRawUnsafe: (sql: string) => PromiseLike<any>;
}) {
  for (const [table, column] of COLUMNS) {
    const existing: { name: string }[] = await db.$queryRawUnsafe(`PRAGMA table_info("${table}")`);
    if (existing.length && !existing.some(c => c.name === column)) {
      await db.$executeRawUnsafe(`ALTER TABLE "${table}" ADD COLUMN "${column}" TEXT`);
    }
  }
}
