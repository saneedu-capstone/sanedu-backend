import type { RequestHandler } from 'express';
import { randomUUID } from 'node:crypto';

declare global {
  namespace Express {
    interface Request {
      requestId: string;
    }
  }
}

export const requestId: RequestHandler = (request, response, next) => {
  const header = request.header('X-Request-ID');
  request.requestId = header && header.length <= 128 ? header : randomUUID();
  response.setHeader('X-Request-ID', request.requestId);
  next();
};
