import { db, initDatabase } from '../db.ts';
import { initCmsSchema, migrateBaselineContent } from '../cmsSchema.ts';

initDatabase();
initCmsSchema();
const inserted = migrateBaselineContent(true);

const integrity = db.prepare('PRAGMA integrity_check').get() as { integrity_check: string };
const fkErrors = db.prepare('PRAGMA foreign_key_check').all();
const tables = db
  .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
  .all() as Array<{ name: string }>;

const counts: Record<string, number> = {};
for (const { name } of tables) {
  const row = db.prepare(`SELECT COUNT(*) AS cnt FROM "${name}"`).get() as { cnt: number };
  counts[name] = row.cnt;
}

console.log(
  JSON.stringify(
    {
      ok: integrity.integrity_check === 'ok' && fkErrors.length === 0,
      integrity: integrity.integrity_check,
      foreignKeyErrors: fkErrors.length,
      insertedOnRun: inserted,
      tableCounts: counts,
    },
    null,
    2
  )
);
