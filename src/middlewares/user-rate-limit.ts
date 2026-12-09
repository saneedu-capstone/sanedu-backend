import { rateLimit } from 'express-rate-limit';

export const userRateLimit = rateLimit({
  windowMs: 60_000,
  limit: 100,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (request) => request.auth!.userId,
  handler: (request, response) => response.status(429).json({ error: { code: 'RATE_LIMITED', message: 'Terlalu banyak permintaan.', details: null, request_id: request.requestId } }),
});
