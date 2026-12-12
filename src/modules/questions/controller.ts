import type { RequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../../types/app-error.js';
import { createQuestionSchema, questionIdParamSchema, updateQuestionSchema } from './schema.js';
import * as questionsService from './service.js';

function validationError(error: ZodError): AppError {
  return new AppError(422, 'INVALID_INPUT', 'Input tidak valid.', error.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message })));
}

export const list: RequestHandler = async (_request, response, next) => {
  try {
    response.json(await questionsService.listQuestions());
  } catch (error) {
    next(error);
  }
};

export const detail: RequestHandler = async (request, response, next) => {
  try {
    const { id } = questionIdParamSchema.parse(request.params);
    response.json(await questionsService.getQuestionById(id));
  } catch (error) {
    next(error instanceof ZodError ? validationError(error) : error);
  }
};

export const create: RequestHandler = async (request, response, next) => {
  try {
    response.status(201).json(await questionsService.createQuestion(createQuestionSchema.parse(request.body)));
  } catch (error) {
    next(error instanceof ZodError ? validationError(error) : error);
  }
};

export const update: RequestHandler = async (request, response, next) => {
  try {
    const { id } = questionIdParamSchema.parse(request.params);
    response.json(await questionsService.updateQuestion(id, updateQuestionSchema.parse(request.body)));
  } catch (error) {
    next(error instanceof ZodError ? validationError(error) : error);
  }
};

export const remove: RequestHandler = async (request, response, next) => {
  try {
    const { id } = questionIdParamSchema.parse(request.params);
    response.json(await questionsService.deleteQuestion(id));
  } catch (error) {
    next(error instanceof ZodError ? validationError(error) : error);
  }
};
