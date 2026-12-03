import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { config } from './config';
import { errorHandler, notFound, rateLimit } from './middleware/common';
import authRoutes from './routes/auth';
import marketRoutes from './routes/markets';
import paperRoutes from './routes/paper';
import watchlistRoutes from './routes/watchlists';

export function createApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.use(
    cors({
      origin: config.isProd ? config.clientOrigin.split(',') : true,
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    }),
  );
  app.use(express.json({ limit: '512kb' }));
  app.use(morgan(config.isProd ? 'combined' : 'dev'));

  app.use('/api', rateLimit({ windowMs: 60_000, max: 600, name: 'api' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'nova-terminal-api',
      time: Date.now(),
      persistence: config.persistence,
      version: '1.0.0',
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/markets', marketRoutes);
  app.use('/api/watchlists', watchlistRoutes);
  app.use('/api/paper', paperRoutes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
