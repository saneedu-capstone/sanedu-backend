import type { RequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../../types/app-error.js';
import { loginSchema, registerSchema } from './schema.js';
import * as authService from './service.js';

function validationError(error: ZodError): AppError {
  return new AppError(422, 'INVALID_INPUT', 'Input tidak valid.', error.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message })));
}

export const register: RequestHandler = async (request, response, next) => {
  try {
    const input = registerSchema.parse(request.body);
    response.status(201).json(await authService.register(input));
  } catch (error) {
    next(error instanceof ZodError ? validationError(error) : error);
  }
};

export const login: RequestHandler = async (request, response, next) => {
  try {
    const input = loginSchema.parse(request.body);
    response.json(await authService.login(input));
  } catch (error) {
    next(error instanceof ZodError ? validationError(error) : error);
  }
};

export const me: RequestHandler = async (request, response, next) => {
  try {
    response.json(await authService.me(request.auth!.userId));
  } catch (error) {
    next(error);
  }
};
