import { DatabaseSync } from 'node:sqlite';
import { initDatabase } from '../db.ts';
import { createDatabaseBackup, initCmsSchema } from '../cmsSchema.ts';

initDatabase();
initCmsSchema();
const result = createDatabaseBackup('cli');

// Verify backup integrity immediately
const verify = new DatabaseSync(result.filePath, { readOnly: true });
const check = verify.prepare('PRAGMA integrity_check').get() as { integrity_check: string };
verify.close();

console.log(
  JSON.stringify(
    {
      ok: check.integrity_check === 'ok',
      integrity: check.integrity_check,
      fileName: result.fileName,
      sizeBytes: result.sizeBytes,
      createdAt: result.createdAt,
    },
    null,
    2
  )
);
