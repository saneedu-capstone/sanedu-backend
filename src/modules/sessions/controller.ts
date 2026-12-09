import type { RequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../../types/app-error.js';
import { answersSchema } from './schema.js';
import * as sessions from './service.js';

function validationError(error: ZodError): AppError {
  return new AppError(422, 'INVALID_INPUT', 'Input tidak valid.', error.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message })));
}

export const listQuestions: RequestHandler = async (_request, response, next) => {
  try {
    response.json(await sessions.listQuestions());
  } catch (error) {
    next(error);
  }
};

export const createSession: RequestHandler = async (request, response, next) => {
  try {
    const session = await sessions.createSession(request.auth!.userId);
    response.status(session.created ? 201 : 200).json({ session_id: session.session_id, status: session.status });
  } catch (error) {
    next(error);
  }
};

export const getAnswers: RequestHandler = async (request, response, next) => {
  try {
    response.json(await sessions.getAnswers(String(request.params.id), request.auth!.userId));
  } catch (error) {
    next(error);
  }
};

export const saveAnswers: RequestHandler = async (request, response, next) => {
  try {
    response.json(await sessions.saveAnswers(String(request.params.id), request.auth!.userId, answersSchema.parse(request.body)));
  } catch (error) {
    next(error instanceof ZodError ? validationError(error) : error);
  }
};

export const submitSession: RequestHandler = async (request, response, next) => {
  try {
    response.status(202).json(await sessions.submitSession(String(request.params.id), request.auth!.userId));
  } catch (error) {
    next(error);
  }
};

export const getResult: RequestHandler = async (request, response, next) => {
  try {
    response.json(await sessions.getResult(request.auth!.userId));
  } catch (error) {
    next(error);
  }
};
