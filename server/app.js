import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookie from 'cookie';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env, isProduction } from './env.js';
import { prisma } from './lib/prisma.js';
import { attachUser } from './middleware/auth.js';
import { errorHandler, notFoundHandler, wrap } from './lib/http.js';
import { authRouter } from './routes/auth.js';
import { catalogRouter } from './routes/catalog.js';
import { appointmentsRouter } from './routes/appointments.js';
import { cronRouter } from './routes/cron.js';
import { emrRouter } from './routes/emr.js';
import { remindersRouter } from './routes/reminders.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');

export const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);

if (env.ALLOWED_ORIGINS.length > 0) {
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || env.ALLOWED_ORIGINS.includes(origin)) return callback(null, true);
        return callback(null, false);
      },
      credentials: true,
    }),
  );
}

app.use(
  helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        'script-src': ["'self'"],
        'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        'font-src': ["'self'", 'https://fonts.gstatic.com', 'data:'],
        'img-src': ["'self'", 'data:', 'https:'],
        'frame-src': ['https://www.google.com', 'https://maps.google.com'],
        'connect-src': ["'self'"],
        'object-src': ["'none'"],
        'base-uri': ["'self'"],
        'form-action': ["'self'"],
        'frame-ancestors': ["'none'"],
      },
    },
    crossOriginEmbedderPolicy: false,
    strictTransportSecurity: isProduction ? undefined : false,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  }),
);

app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: false, limit: '100kb' }));

app.use((req, _res, next) => {
  const header = req.headers.cookie;
  req.cookies = header ? cookie.parse(header) : {};
  next();
});

app.use('/api', wrap(attachUser));

app.get(
  '/api/health',
  wrap(async (_req, res) => {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok', time: new Date().toISOString(), environment: env.NODE_ENV });
  }),
);

app.use('/api/auth', authRouter);
app.use('/api', catalogRouter);
app.use('/api/appointments', appointmentsRouter);
app.use('/api/emr', emrRouter);
app.use('/api/reminders', remindersRouter);
app.use('/api/cron', cronRouter);

app.use('/api', notFoundHandler);

app.use(
  express.static(path.join(root, 'public'), {
    extensions: ['html'],
    maxAge: isProduction ? '1h' : 0,
    setHeaders(res, filePath) {
      if (filePath.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache');
    },
  }),
);

// Client-side routing for the React portals bundle.
app.get('/app/*', (_req, res, next) => {
  res.sendFile(path.join(root, 'public', 'app', 'index.html'), (error) => (error ? next() : undefined));
});

app.get('/', (_req, res) => res.sendFile(path.join(root, 'public', 'index.html')));

app.use(notFoundHandler);
app.use(errorHandler);
