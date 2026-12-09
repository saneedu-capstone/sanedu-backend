import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { env } from './config/env.js';
import { pool } from './config/database.js';
import { errorHandler } from './middlewares/error-handler.js';
import { requestId } from './middlewares/request-id.js';
import { apiRouter } from './routes/index.js';

export const app = express();

app.use(helmet());
app.use(cors({ origin: env.corsOrigin }));
app.use(express.json({ limit: '16kb' }));
app.use(requestId);
app.use('/api/v1/auth/login', rateLimit({ windowMs: 60_000, limit: 5, standardHeaders: true, legacyHeaders: false, handler: (request, response) => response.status(429).json({ error: { code: 'RATE_LIMITED', message: 'Terlalu banyak percobaan.', details: null, request_id: request.requestId } }) }));
app.use('/api/v1', rateLimit({ windowMs: 60_000, limit: 60, standardHeaders: true, legacyHeaders: false, skip: (request) => request.path === '/health' || request.path === '/auth/login' }));

app.get('/api/v1/health', async (request, response) => {
  try {
    await pool.query('SELECT 1');
    response.json({ status: 'ok', service: 'sanedu-backend', version: '0.1.0', database: 'up' });
  } catch {
    response.status(503).json({
      error: { code: 'SERVICE_UNAVAILABLE', message: 'Database tidak tersedia.', details: null, request_id: request.requestId },
      status: 'degraded',
      service: 'sanedu-backend',
      version: '0.1.0',
      database: 'down',
    });
  }
});

app.use('/api', apiRouter);
app.use(errorHandler);
