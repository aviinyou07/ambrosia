import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import apiRouter from './routes.js';
import { errorHandler } from './middleware/errorHandler.js';
import { securityHeaders } from './middleware/security.js';
import { pool } from './config/db.js';
import { ensureBucket, storageInfo } from './modules/media/services/storage.service.js';
import { ensureSchemaMigrations } from './database/ensureMigrations.js';
import { getJwtSecret } from './utils/validation.js';
import { isMailConfigured } from './services/mail.service.js';

dotenv.config();

// Fail fast on startup in production if JWT_SECRET is missing or weak
getJwtSecret();

const app = express();
const PORT = process.env.PORT || 5000;
const isProduction = process.env.NODE_ENV === 'production';

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(securityHeaders);

// Allowed CORS Origins (Storefront, Admin, Local development)
const allowedOrigins = new Set(
  (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean)
);

const isAllowedOrigin = (origin?: string): boolean => {
  if (!origin) return true;
  if (allowedOrigins.has(origin)) return true;
  if (!isProduction && (origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:'))) {
    return true;
  }
  return false;
};

app.use(cors({
  origin: (origin, callback) => {
    if (isAllowedOrigin(origin)) {
      return callback(null, true);
    }
    const err = new Error(`Origin ${origin} not allowed by CORS`) as Error & { statusCode?: number };
    err.statusCode = 403;
    return callback(err);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// Body parser (captures rawBody buffer for webhook HMAC verification)
app.use(express.json({
  limit: '2mb',
  verify: (req, _res, buf) => {
    (req as express.Request & { rawBody?: Buffer }).rawBody = buf;
  },
}));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Static uploads fallback (hardened against inline script execution)
const uploadsDir = path.resolve(process.cwd(), 'uploads');
app.use('/uploads', express.static(uploadsDir, {
  setHeaders: (res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  },
}));

// Health check
app.get('/api/health', async (_req, res) => {
  const storage = storageInfo();
  try {
    const dbRes = await pool.query('SELECT NOW()');
    res.json({
      status: 'healthy',
      service: 'Ambrosia Modular Backend',
      timestamp: new Date().toISOString(),
      database: 'connected',
      storage: storage.mode,
      mail: isMailConfigured() ? 'resend' : 'disabled',
      dbTime: dbRes.rows[0].now,
    });
  } catch (error: any) {
    console.error('[health] database check failed:', error?.message || error);
    res.status(503).json({
      status: 'degraded',
      service: 'Ambrosia Modular Backend',
      database: 'disconnected',
      storage: storage.mode,
      ...(isProduction ? {} : { error: error?.message }),
    });
  }
});

// Central API Routes
app.use('/api/v1', apiRouter);

// 404 Route Handler
app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: 'Endpoint not found',
  });
});

// Global Error Handler
app.use(errorHandler);

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Promise Rejection:', reason);
});

let server: ReturnType<typeof app.listen>;

// Graceful shutdown
const shutdown = (signal: string) => {
  console.log(`${signal} signal received: closing HTTP server and database pool`);
  const forceTimer = setTimeout(() => {
    console.error('Force exiting after graceful shutdown timeout');
    process.exit(1);
  }, 10_000);
  forceTimer.unref();

  if (server) {
    server.close(async () => {
      await pool.end().catch(() => {});
      console.log('Database pool closed');
      process.exit(signal === 'uncaughtException' ? 1 : 0);
    });
  } else {
    void pool.end().finally(() => process.exit(1));
  }
};

process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
  shutdown('uncaughtException');
});

const startServer = async () => {
  await ensureSchemaMigrations();
  await ensureBucket();

  server = app.listen(PORT, () => {
    console.log(`🚀 Ambrosia Backend Server listening on http://localhost:${PORT}`);
    console.log(`📡 API Base URL: http://localhost:${PORT}/api/v1`);
    const s = storageInfo();
    console.log(`🗄️  Storage: ${s.mode}${s.endpoint ? ` -> ${s.endpoint}/${s.bucket}` : ''}`);
    console.log(`✉️  Mail: ${isMailConfigured() ? 'resend' : 'disabled'}`);
  });
  server.requestTimeout = 30_000;
};

void startServer();

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

export default app;
