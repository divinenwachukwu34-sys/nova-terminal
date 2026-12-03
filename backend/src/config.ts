import path from 'node:path';
import dotenv from 'dotenv';

// Load .env from the backend folder first, then the monorepo root, without
// overwriting values that are already defined (e.g. by Docker Compose).
dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../.env') });

export const config = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 4000),
  jwtSecret: process.env.JWT_SECRET || 'nova-dev-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  persistence: (process.env.PERSISTENCE || 'json') as 'json' | 'postgres',
  databaseUrl: process.env.DATABASE_URL,
  binanceRest: process.env.BINANCE_REST || 'https://data-api.binance.vision',
  binanceWs: process.env.BINANCE_WS || 'wss://data-stream.binance.vision',
  isProd: (process.env.NODE_ENV ?? 'development') === 'production',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
};

if (config.isProd && config.jwtSecret.includes('change-me')) {
  // eslint-disable-next-line no-console
  console.warn('[nova] WARNING: running in production with a default JWT_SECRET.');
}
