import 'dotenv/config';
import path from 'node:path';
import { migrate } from 'drizzle-orm/neon-serverless/migrator';
import { closePool, getDb } from '../lib/db';

export async function runMigrations(): Promise<void> {
  const db = getDb();
  const migrationsFolder = path.resolve(process.cwd(), 'lib/db/migrations');
  await migrate(db, { migrationsFolder });
}

if (require.main === module) {
  runMigrations()
    .then(async () => {
      await closePool();
      process.stdout.write('Migrations applied successfully.\n');
    })
    .catch(async (err) => {
      await closePool();
      process.stderr.write(`Migration failed: ${String(err)}\n`);
      process.exit(1);
    });
}
