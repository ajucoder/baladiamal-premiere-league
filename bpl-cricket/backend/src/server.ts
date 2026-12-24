import http from 'http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from './config/env';
import { getDb } from './config/db';
import { seedIfEmpty } from './config/seedData';
import { initSocket } from './realtime/socket';
import authRoutes from './routes/authRoutes';
import publicRoutes from './routes/publicRoutes';
import scoringRoutes from './routes/scoringRoutes';
import adminRoutes from './routes/adminRoutes';

export function createApp() {
  getDb();
  seedIfEmpty();

  const app = express();
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin: env.CORS_ORIGINS,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));

  // Rate limiting for API protection
  const limiter = rateLimit({
    windowMs: 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
  });
  app.use('/api', limiter);

  // API Routes
  app.use('/api/auth', authRoutes);
  app.use('/api/matches', scoringRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api', publicRoutes);

  // 404 handler
  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  // Global error handler
  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('[BPL Server Error]', err);
    res.status(500).json({ error: env.NODE_ENV === 'production' ? 'Internal server error' : err.message });
  });

  return app;
}

if (require.main === module) {
  const app = createApp();
  const server = http.createServer(app);
  initSocket(server);

  server.listen(env.PORT, () => {
    console.log('====================================================');
    console.log(' BALADIAMAL PREMIERE LEAGUE (BPL) - BACKEND ONLINE ');
    console.log(` REST API   : http://localhost:${env.PORT}/api`);
    console.log(` Health     : http://localhost:${env.PORT}/api/health`);
    console.log(` Socket.IO  : ws://localhost:${env.PORT}`);
    console.log(` DB Mode    : ${env.DB_MODE}`);
    console.log('====================================================');
  });
}
