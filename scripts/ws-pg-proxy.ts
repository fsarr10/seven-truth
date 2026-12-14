import net from 'node:net';
import http from 'node:http';
import { WebSocketServer } from 'ws';

export interface WsPgProxyHandle {
  host: string;
  port: number;
  proxyAddress: string;
  close: () => Promise<void>;
}

/**
 * Starts a local WebSocket-to-TCP bridge so @neondatabase/serverless Pool
 * executes full PostgreSQL wire-protocol transactions over WebSockets against a local Postgres instance.
 */
export async function startWsPgProxy(
  pgHost: string,
  pgPort: number,
  listenPort = 0
): Promise<WsPgProxyHandle> {
  const server = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('Seven Truth local Neon WS-to-PG proxy active\n');
  });

  const wss = new WebSocketServer({ server });

  wss.on('connection', (ws) => {
    const tcp = net.connect({ host: pgHost, port: pgPort });

    ws.on('message', (data: Buffer | ArrayBuffer | Buffer[]) => {
      if (tcp.destroyed) return;
      if (Buffer.isBuffer(data)) {
        tcp.write(data);
      } else if (data instanceof ArrayBuffer) {
        tcp.write(Buffer.from(data));
      } else if (Array.isArray(data)) {
        tcp.write(Buffer.concat(data));
      }
    });

    tcp.on('data', (chunk) => {
      if (ws.readyState === ws.OPEN) {
        ws.send(chunk);
      }
    });

    const cleanup = () => {
      if (!tcp.destroyed) tcp.destroy();
      if (ws.readyState === ws.OPEN || ws.readyState === ws.CONNECTING) {
        ws.close();
      }
    };

    ws.on('close', cleanup);
    ws.on('error', cleanup);
    tcp.on('close', cleanup);
    tcp.on('error', cleanup);
  });

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(listenPort, '127.0.0.1', () => resolve());
  });

  const addr = server.address();
  if (!addr || typeof addr === 'string') {
    throw new Error('Failed to bind WS-PG proxy port');
  }

  return {
    host: '127.0.0.1',
    port: addr.port,
    proxyAddress: `127.0.0.1:${addr.port}`,
    close: () =>
      new Promise<void>((resolve) => {
        for (const client of wss.clients) {
          client.terminate();
        }
        wss.close(() => {
          server.close(() => resolve());
        });
      }),
  };
}

if (require.main === module) {
  const pgHost = process.env.PG_HOST ?? '127.0.0.1';
  const pgPort = Number(process.env.PG_PORT ?? 5432);
  const listenPort = Number(process.env.WS_PROXY_PORT ?? 5488);
  startWsPgProxy(pgHost, pgPort, listenPort).then((handle) => {
    process.stdout.write(
      `Neon WS-to-PG proxy listening on ws://${handle.proxyAddress} -> ${pgHost}:${pgPort}\n`
    );
  });
}
