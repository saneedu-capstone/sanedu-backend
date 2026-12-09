import type { RequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../../types/app-error.js';
import { createUserSchema, listUsersSchema, updateUserSchema, userIdParamSchema } from './schema.js';
import * as usersService from './service.js';

function validationError(error: ZodError): AppError {
  return new AppError(422, 'INVALID_INPUT', 'Input tidak valid.', error.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message })));
}

export const list: RequestHandler = async (request, response, next) => {
  try {
    const query = listUsersSchema.parse(request.query);
    response.json(await usersService.listUsers(query));
  } catch (error) {
    next(error instanceof ZodError ? validationError(error) : error);
  }
};

export const detail: RequestHandler = async (request, response, next) => {
  try {
    const { id } = userIdParamSchema.parse(request.params);
    response.json(await usersService.getUserById(id));
  } catch (error) {
    next(error instanceof ZodError ? validationError(error) : error);
  }
};

export const create: RequestHandler = async (request, response, next) => {
  try {
    const input = createUserSchema.parse(request.body);
    response.status(201).json(await usersService.createUser(input));
  } catch (error) {
    next(error instanceof ZodError ? validationError(error) : error);
  }
};

export const update: RequestHandler = async (request, response, next) => {
  try {
    const { id } = userIdParamSchema.parse(request.params);
    const input = updateUserSchema.parse(request.body);
    response.json(await usersService.updateUser(id, input));
  } catch (error) {
    next(error instanceof ZodError ? validationError(error) : error);
  }
};

export const remove: RequestHandler = async (request, response, next) => {
  try {
    const { id } = userIdParamSchema.parse(request.params);
    response.json(await usersService.deleteUser(id));
  } catch (error) {
    next(error instanceof ZodError ? validationError(error) : error);
  }
};
