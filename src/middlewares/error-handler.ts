import type { ErrorRequestHandler } from 'express';
import { AppError } from '../types/app-error.js';

export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof AppError) {
    response.status(error.statusCode).json({ message: error.message });
    return;
  }

  if (typeof error === 'object' && error && 'code' in error) {
    const code = error.code;

    if (code === '23505') {
      response.status(409).json({ message: 'Data duplikat' });
      return;
    }

    if (code === '23503' || code === '23514') {
      response.status(422).json({ message: 'Data referensi atau nilai tidak valid' });
      return;
    }
  }

  console.error(error);
  response.status(500).json({ message: 'Terjadi kesalahan internal' });
};
