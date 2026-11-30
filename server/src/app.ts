import compression from 'compression';
import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import helmet from 'helmet';
import { env } from './config/env.js';
import { prisma } from './config/db.js';
import { authMiddleware } from './middlewares/auth.js';
import { errorHandler, notFoundHandler } from './middlewares/error.js';
import { apiLimiter } from './middlewares/rateLimit.js';
import { authRouter } from './routes/auth.js';
import { calendarRouter } from './routes/calendar.js';
import { courseRouter } from './routes/courses.js';
import { taskRouter } from './routes/tasks.js';
import { telegramRouter } from './routes/telegram.js';
import { initBots } from './services/botService.js';
import { checkAndSendReminders, initCron, stopCron } from './services/cronService.js';

function corsOrigin(origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) {
  if (!origin || env.corsOrigins.includes('*') || env.corsOrigins.includes(origin)) {
    return callback(null, true);
  }
  return callback(null, false);
}

function cronGuard(req: express.Request, res: express.Response, next: express.NextFunction) {
  if (env.cronSecret) {
    const provided = req.get('x-cron-secret') ?? String(req.query.secret ?? '');
    if (provided === env.cronSecret) return next();
    return res.status(401).json({ message: 'Cron secret tidak valid' });
  }
  if (env.isProduction) {
    return res.status(404).json({ message: 'Not found' });
  }
  return authMiddleware(req, res, next);
}

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: env.isProduction
        ? {
            directives: {
              defaultSrc: ["'self'"],
              scriptSrc: ["'self'", "'unsafe-inline'"],
              styleSrc: ["'self'", "'unsafe-inline'"],
              imgSrc: ["'self'", 'data:', 'https:'],
              connectSrc: ["'self'", 'https:'],
              fontSrc: ["'self'", 'data:'],
              workerSrc: ["'self'", 'blob:'],
              manifestSrc: ["'self'"],
              objectSrc: ["'none'"],
              baseUri: ["'self'"],
              frameAncestors: ["'none'"],
            },
          }
        : false,
      crossOriginEmbedderPolicy: false,
    }),
  );
  app.use(cors({ origin: corsOrigin }));
  app.use(compression());
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      return res.json({
        ok: true,
        service: 'studyhub',
        db: 'up',
        uptime: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
      });
    } catch {
      return res.status(503).json({ ok: false, service: 'studyhub', db: 'down' });
    }
  });

  app.use('/api', apiLimiter);
  // Respons API berisi data per akun — jangan pernah disimpan di cache browser/proxy.
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.use('/api/auth', authRouter);
  app.use('/api/courses', courseRouter);
  app.use('/api/tasks', taskRouter);
  app.use('/api/telegram', telegramRouter);
  app.use('/api/calendar', calendarRouter);

  // Dev/testing: trigger cron manual. Di production wajib memakai CRON_SECRET.
  app.post('/api/_cron-test', cronGuard, async (_req, res) => {
    const result = await checkAndSendReminders();
    res.json(result);
  });

  // Serve frontend (hasil `npm run build` di client/) dari backend yang sama.
  const clientDist = path.resolve(__dirname, '../../client/dist');
  if (fs.existsSync(clientDist)) {
    app.use(
      express.static(clientDist, {
        maxAge: '1d',
        index: false,
        setHeaders: (res, filePath) => {
          if (/\.(html|webmanifest)$/.test(filePath) || /(?:^|[/\\])(sw|registerSW)\.js$/.test(filePath)) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      }),
    );
    // SPA fallback: semua GET non-API yang menerima HTML → index.html (react-router).
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
      if (!req.accepts('html')) return next();
      res.sendFile(path.join(clientDist, 'index.html'));
    });
    console.log(`[studyhub] serving frontend dari ${clientDist}`);
  } else {
    console.log('[studyhub] client/dist tidak ada — frontend tidak di-serve (jalankan build client / vite dev)');
  }

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

export function startServer() {
  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`[studyhub] listening on :${env.port} (${env.nodeEnv})`);
    initBots().catch((e) => console.error('[bot] init gagal:', e));
    initCron();
  });

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[studyhub] ${signal} diterima — menutup server...`);
    stopCron();
    server.close(async () => {
      await prisma.$disconnect();
      console.log('[studyhub] shutdown selesai');
      process.exit(0);
    });
    setTimeout(() => {
      console.error('[studyhub] shutdown timeout — keluar paksa');
      process.exit(1);
    }, 10_000).unref();
  };

  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
  return server;
}

const isMain = process.argv[1]?.endsWith('app.ts') || process.argv[1]?.endsWith('app.js');
if (isMain) {
  startServer();
}
