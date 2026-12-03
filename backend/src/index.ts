import http from 'node:http';
import { createApp } from './app';
import { config } from './config';
import { marketService } from './services/marketService';
import { initStore } from './store';
import { attachWebSocket } from './ws';

async function main(): Promise<void> {
  await initStore();
  marketService.start();

  const app = createApp();
  const server = http.createServer(app);
  attachWebSocket(server);

  server.listen(config.port, () => {
    // eslint-disable-next-line no-console
    console.log(`\n  NOVA Terminal API → http://localhost:${config.port}`);
    console.log(`  mode: ${config.nodeEnv} | persistence: ${config.persistence}`);
    console.log(`  websocket: ws://localhost:${config.port}/ws\n`);
  });

  const shutdown = (signal: string) => {
    // eslint-disable-next-line no-console
    console.log(`[nova] ${signal} received, shutting down.`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

void main().catch((error) => {
  // eslint-disable-next-line no-console
  console.error('[nova] fatal startup error', error);
  process.exit(1);
});
