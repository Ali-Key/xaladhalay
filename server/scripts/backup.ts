import { initDatabase } from '../db.ts';
import { createDatabaseBackup, initCmsSchema } from '../cmsSchema.ts';

initDatabase();
initCmsSchema();
const result = createDatabaseBackup('cli');

console.log(
  JSON.stringify(
    {
      ok: result.integrity === 'ok',
      integrity: result.integrity,
      fileName: result.fileName,
      sizeBytes: result.sizeBytes,
      prunedCount: result.prunedCount,
      createdAt: result.createdAt,
    },
    null,
    2
  )
);
