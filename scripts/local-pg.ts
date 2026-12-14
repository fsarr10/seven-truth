import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { startWsPgProxy, type WsPgProxyHandle } from './ws-pg-proxy';

function resolvePgBin(): string {
  if (process.env.PG_BIN_DIR) return process.env.PG_BIN_DIR;
  const base = '/usr/lib/postgresql';
  if (fs.existsSync(base)) {
    const versions = fs
      .readdirSync(base)
      .filter((d) => fs.existsSync(path.join(base, d, 'bin', 'initdb')))
      .sort((a, b) => Number(b) - Number(a));
    if (versions[0]) {
      return path.join(base, versions[0], 'bin');
    }
  }
  return '/usr/bin';
}

const PG_BIN = resolvePgBin();

function pgCmd(bin: string, args: string[], env?: NodeJS.ProcessEnv): string {
  return execFileSync(path.join(PG_BIN, bin), args, {
    encoding: 'utf8',
    env: { ...process.env, LC_ALL: 'C.UTF-8', ...env },
  });
}

export async function findFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      if (!addr || typeof addr === 'string') {
        srv.close();
        reject(new Error('Failed to get free port'));
        return;
      }
      const port = addr.port;
      srv.close(() => resolve(port));
    });
  });
}

export interface LocalPgCluster {
  dataDir: string;
  pgPort: number;
  databaseUrl: string;
  wsProxy: WsPgProxyHandle;
  stop: () => Promise<void>;
}

/**
 * Initializes (if needed) and starts an isolated user-space PostgreSQL 16 cluster + WebSocket bridge
 * so @neondatabase/serverless Pool connects over WebSockets cleanly in tests and local dev.
 */
export async function startLocalPgCluster(opts?: {
  dataDir?: string;
  dbName?: string;
  pgPort?: number;
  wsPort?: number;
  fresh?: boolean;
}): Promise<LocalPgCluster> {
  const dataDir =
    opts?.dataDir ?? path.resolve(process.cwd(), '.local-pg', 'cluster');
  const socketDir = path.join(dataDir, 'run');
  const dbName = opts?.dbName ?? 'seven_truth';
  const pgPort = opts?.pgPort ?? (await findFreePort());

  if (opts?.fresh && fs.existsSync(dataDir)) {
    try {
      pgCmd('pg_ctl', ['-D', dataDir, '-m', 'immediate', 'stop']);
    } catch {
      // ignore if not running
    }
    fs.rmSync(dataDir, { recursive: true, force: true });
  }

  const isInitialized = fs.existsSync(path.join(dataDir, 'PG_VERSION'));
  if (!isInitialized) {
    fs.mkdirSync(dataDir, { recursive: true });
    pgCmd('initdb', [
      '-D',
      dataDir,
      '-U',
      'postgres',
      '-A',
      'trust',
      '--encoding=UTF8',
      '--no-locale',
    ]);
    fs.mkdirSync(socketDir, { recursive: true });
    fs.appendFileSync(
      path.join(dataDir, 'postgresql.conf'),
      `\nlisten_addresses = '127.0.0.1'\nunix_socket_directories = '${socketDir}'\nfsync = off\nsynchronous_commit = off\nfull_page_writes = off\nmax_connections = 50\n`
    );
  } else {
    fs.mkdirSync(socketDir, { recursive: true });
  }

  // Start if not already running on pgPort
  let alreadyRunning = false;
  try {
    pgCmd('pg_isready', ['-h', '127.0.0.1', '-p', String(pgPort)]);
    alreadyRunning = true;
  } catch {
    alreadyRunning = false;
  }

  if (!alreadyRunning) {
    pgCmd('pg_ctl', [
      '-D',
      dataDir,
      '-l',
      path.join(dataDir, 'postgres.log'),
      '-o',
      `-p ${pgPort} -k ${socketDir}`,
      '-w',
      'start',
    ]);
  }

  // Create database if missing
  try {
    pgCmd('createdb', ['-h', '127.0.0.1', '-p', String(pgPort), '-U', 'postgres', dbName]);
  } catch {
    // already exists
  }

  const wsProxy = await startWsPgProxy('127.0.0.1', pgPort, opts?.wsPort ?? 0);
  const databaseUrl = `postgresql://postgres@127.0.0.1:${pgPort}/${dbName}`;

  return {
    dataDir,
    pgPort,
    databaseUrl,
    wsProxy,
    stop: async () => {
      await wsProxy.close();
      try {
        pgCmd('pg_ctl', ['-D', dataDir, '-m', 'fast', 'stop']);
      } catch {
        // ignore
      }
    },
  };
}
