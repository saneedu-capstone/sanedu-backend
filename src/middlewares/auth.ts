import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from '../types/app-error.js';

type UserRole = 'student' | 'consultant';

declare global {
  namespace Express {
    interface Request {
      auth?: {
        userId: string;
        role: UserRole;
      };
    }
  }
}

export const requireAuth: RequestHandler = (request, _response, next) => {
  const header = request.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return next(new AppError(401, 'UNAUTHORIZED', 'Token autentikasi tidak ditemukan'));
  }

  try {
    const payload = jwt.verify(header.slice(7), env.jwtSecret) as { sub?: string; role?: UserRole };
    if (!payload.sub || (payload.role !== 'student' && payload.role !== 'consultant')) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Token tidak valid atau kedaluwarsa'));
    }

    request.auth = { userId: payload.sub, role: payload.role };
    next();
  } catch {
    next(new AppError(401, 'UNAUTHORIZED', 'Token tidak valid atau kedaluwarsa'));
  }
};

export function requireRole(role: UserRole): RequestHandler {
  return (request, _response, next) => {
    if (request.auth?.role !== role) {
      return next(new AppError(403, 'FORBIDDEN', 'Anda tidak memiliki akses ke resource ini'));
    }

    next();
  };
}
