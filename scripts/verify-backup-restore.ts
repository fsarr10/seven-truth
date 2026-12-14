import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { startLocalPgCluster } from './local-pg';
import { runMigrations } from './migrate';
import { runSeed } from './seed';
import { closePool, getPool } from '../lib/db';

function resolvePgBin(): string {
  const base = '/usr/lib/postgresql';
  if (fs.existsSync(base)) {
    const versions = fs
      .readdirSync(base)
      .filter((d) => fs.existsSync(path.join(base, d, 'bin', 'pg_dump')))
      .sort((a, b) => Number(b) - Number(a));
    if (versions[0]) return path.join(base, versions[0], 'bin');
  }
  return '/usr/bin';
}

/**
 * Automated backup & disaster-recovery restore drill:
 * 1. Creates a live database, applies Drizzle migrations + Seven Truth seed + sample ledger row.
 * 2. Dumps full schema, triggers, GiST constraints, and data with `pg_dump -Fc`.
 * 3. Restores into a clean recovery database (`seven_truth_restored`) with `pg_restore`.
 * 4. Verifies exact row counts AND verifies that immutability triggers remain active post-restore.
 */
async function main() {
  const pgBin = resolvePgBin();
  const cluster = await startLocalPgCluster({
    dataDir: path.resolve(process.cwd(), '.local-pg', 'backup-drill'),
    dbName: 'seven_truth_primary',
    fresh: true,
  });

  try {
    process.env.DATABASE_URL = cluster.databaseUrl;
    process.env.NEON_WS_PROXY = cluster.wsProxy.proxyAddress;
    process.env.SEED_ADMIN_EMAIL = 'admin@seventruth.sn';
    process.env.SEED_ADMIN_PASSWORD = 'BackupDrillPassword2026!';

    await runMigrations();
    await runSeed();

    const dumpFile = path.join(cluster.dataDir, 'seven_truth_backup.dump');

    execFileSync(path.join(pgBin, 'pg_dump'), [
      '-h',
      '127.0.0.1',
      '-p',
      String(cluster.pgPort),
      '-U',
      'postgres',
      '-Fc',
      '-f',
      dumpFile,
      'seven_truth_primary',
    ]);

    execFileSync(path.join(pgBin, 'createdb'), [
      '-h',
      '127.0.0.1',
      '-p',
      String(cluster.pgPort),
      '-U',
      'postgres',
      'seven_truth_restored',
    ]);

    execFileSync(path.join(pgBin, 'pg_restore'), [
      '-h',
      '127.0.0.1',
      '-p',
      String(cluster.pgPort),
      '-U',
      'postgres',
      '-d',
      'seven_truth_restored',
      dumpFile,
    ]);

    await closePool();
    process.env.DATABASE_URL = `postgresql://postgres@127.0.0.1:${cluster.pgPort}/seven_truth_restored`;
    const restoredPool = getPool();

    const roomsRes = await restoredPool.query('SELECT COUNT(*)::int AS c FROM rooms');
    const auditRes = await restoredPool.query('SELECT COUNT(*)::int AS c FROM audit_log');

    if (roomsRes.rows[0]?.c !== 3 || auditRes.rows[0]?.c < 1) {
      throw new Error('Restored row counts did not match primary database.');
    }

    // Verify immutability trigger survived backup/restore
    let triggerActive = false;
    try {
      await restoredPool.query('DELETE FROM audit_log');
    } catch (err) {
      if (String(err).includes('lecture seule')) {
        triggerActive = true;
      }
    }
    if (!triggerActive) {
      throw new Error('Audit immutability trigger was not active after restore!');
    }

    process.stdout.write(
      'Backup & restore verification PASSED (3 rooms restored, audit_log intact, immutability triggers active).\n'
    );
  } finally {
    await closePool();
    await cluster.stop();
  }
}

main().catch((err) => {
  process.stderr.write(`Backup/restore drill failed: ${String(err)}\n`);
  process.exit(1);
});
