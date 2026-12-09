import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from '../types/app-error.js';

export type AuthUser = {
  userId: string;
  role: 'student' | 'consultant';
};

declare global {
  namespace Express {
    interface Request {
      auth?: AuthUser;
    }
  }
}

export const requireAuth: RequestHandler = (request, _response, next) => {
  const authorization = request.header('Authorization');

  if (!authorization?.startsWith('Bearer ')) {
    next(new AppError(401, 'UNAUTHORIZED', 'Token autentikasi wajib diisi.'));
    return;
  }

  try {
    const payload = jwt.verify(authorization.slice(7), env.jwtSecret);

    if (typeof payload === 'string' || typeof payload.sub !== 'string' || (payload.role !== 'student' && payload.role !== 'consultant')) {
      throw new Error('Invalid token payload');
    }

    request.auth = { userId: payload.sub, role: payload.role };
    next();
  } catch {
    next(new AppError(401, 'UNAUTHORIZED', 'Token autentikasi tidak valid atau kedaluwarsa.'));
  }
};

export function requireRole(...roles: AuthUser['role'][]): RequestHandler {
  return (request, _response, next) => {
    if (!request.auth || !roles.includes(request.auth.role)) {
      next(new AppError(403, 'FORBIDDEN', 'Anda tidak memiliki akses ke resource ini.'));
      return;
    }

    next();
  };
}
