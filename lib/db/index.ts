import { neonConfig, Pool } from '@neondatabase/serverless';
import { drizzle, type NeonDatabase } from 'drizzle-orm/neon-serverless';
import ws from 'ws';
import * as schema from './schema';

neonConfig.webSocketConstructor = ws;

/**
 * When NEON_WS_PROXY is provided (for local dev, CI, and Playwright E2E against a local PostgreSQL cluster),
 * route @neondatabase/serverless Pool WebSocket connections through the local WS-to-TCP proxy.
 * In production on Neon (*.neon.tech), leave NEON_WS_PROXY unset so Neon's native TLS WebSocket endpoint is used.
 */
function configureNeonTransport() {
  const wsProxy = process.env.NEON_WS_PROXY;
  if (wsProxy && wsProxy.trim().length > 0) {
    neonConfig.wsProxy = () => wsProxy.trim();
    neonConfig.useSecureWebSocket = false;
    neonConfig.pipelineTLS = false;
    neonConfig.pipelineConnect = false;
  }
}

declare global {
  // eslint-disable-next-line no-var
  var __sevenTruthPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __sevenTruthDb: NeonDatabase<typeof schema> | undefined;
}

export function getPool(): Pool {
  configureNeonTransport();
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL environment variable is not set.');
  }
  if (!globalThis.__sevenTruthPool) {
    globalThis.__sevenTruthPool = new Pool({
      connectionString,
      max: 10,
    });
  }
  return globalThis.__sevenTruthPool;
}

export function getDb(): NeonDatabase<typeof schema> {
  if (!globalThis.__sevenTruthDb) {
    globalThis.__sevenTruthDb = drizzle(getPool(), { schema });
  }
  return globalThis.__sevenTruthDb;
}

export async function closePool(): Promise<void> {
  if (globalThis.__sevenTruthPool) {
    const p = globalThis.__sevenTruthPool;
    globalThis.__sevenTruthPool = undefined;
    globalThis.__sevenTruthDb = undefined;
    await p.end();
  }
}

export type DbClient = NeonDatabase<typeof schema>;
export type DbTransaction = Parameters<Parameters<DbClient['transaction']>[0]>[0];
export type DbExecutor = DbClient | DbTransaction;

export { schema };
