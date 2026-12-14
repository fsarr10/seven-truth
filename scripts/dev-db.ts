import path from 'node:path';
import { startLocalPgCluster } from './local-pg';
import { runMigrations } from './migrate';
import { runSeed } from './seed';
import { closePool } from '../lib/db';

const PG_PORT = Number(process.env.LOCAL_PG_PORT ?? 5439);
const WS_PORT = Number(process.env.LOCAL_WS_PORT ?? 5488);

async function main() {
  const cluster = await startLocalPgCluster({
    dataDir: path.resolve(process.cwd(), '.local-pg', 'dev'),
    dbName: 'seven_truth',
    pgPort: PG_PORT,
    wsPort: WS_PORT,
    fresh: false,
  });

  process.env.DATABASE_URL = cluster.databaseUrl;
  process.env.NEON_WS_PROXY = cluster.wsProxy.proxyAddress;
  process.env.SEED_ADMIN_EMAIL =
    process.env.SEED_ADMIN_EMAIL || 'admin@seventruth.sn';
  process.env.SEED_ADMIN_PASSWORD =
    process.env.SEED_ADMIN_PASSWORD || 'SevenTruth-Admin-2026!';

  await runMigrations();
  const seeded = await runSeed();
  await closePool();

  process.stdout.write(
    `Local Postgres (${cluster.databaseUrl}) + Neon WS bridge (${cluster.wsProxy.proxyAddress}) ready. Admin: ${seeded.adminEmail}\n`
  );

  const shutdown = async () => {
    await cluster.stop();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  process.stderr.write(`Local dev DB failed: ${String(err)}\n`);
  process.exit(1);
});
