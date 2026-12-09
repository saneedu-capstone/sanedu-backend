import type { ErrorRequestHandler } from 'express';
import { AppError } from '../types/app-error.js';

export const errorHandler: ErrorRequestHandler = (error, request, response, _next) => {
  if (error instanceof AppError) {
    response.status(error.statusCode).json({
      error: {
        code: error.code,
        message: error.message,
        details: error.details ?? null,
        request_id: request.requestId,
      },
    });
    return;
  }

  if (typeof error === 'object' && error && 'code' in error) {
    const databaseCode = error.code;

    if (databaseCode === '23505') {
      response.status(409).json({
        error: {
          code: 'CONFLICT',
          message: 'Data duplikat.',
          details: null,
          request_id: request.requestId,
        },
      });
      return;
    }

    if (databaseCode === '23503' || databaseCode === '23514') {
      response.status(422).json({
        error: {
          code: 'INVALID_INPUT',
          message: 'Data referensi atau nilai tidak valid.',
          details: null,
          request_id: request.requestId,
        },
      });
      return;
    }
  }

  console.error({ request_id: request.requestId, error });
  response.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Terjadi kesalahan internal.',
      details: null,
      request_id: request.requestId,
    },
  });
};
