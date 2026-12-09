import type { RequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../../types/app-error.js';
import { listSessionsSchema, reviewSchema } from './schema.js';
import * as admin from './service.js';

function invalid(error: ZodError) { return new AppError(422, 'INVALID_INPUT', 'Input tidak valid.', error.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message }))); }
export const list: RequestHandler = async (request, response, next) => { try { response.json(await admin.listSessions(listSessionsSchema.parse(request.query))); } catch (error) { next(error instanceof ZodError ? invalid(error) : error); } };
export const detail: RequestHandler = async (request, response, next) => { try { response.json(await admin.sessionDetail(String(request.params.id))); } catch (error) { next(error); } };
export const regenerate: RequestHandler = async (request, response, next) => { try { response.status(202).json(await admin.regenerate(String(request.params.id))); } catch (error) { next(error); } };
export const review: RequestHandler = async (request, response, next) => { try { response.json(await admin.reviewRecommendation(String(request.params.id), request.auth!.userId, reviewSchema.parse(request.body))); } catch (error) { next(error instanceof ZodError ? invalid(error) : error); } };
export const release: RequestHandler = async (request, response, next) => { try { response.json(await admin.release(String(request.params.id))); } catch (error) { next(error); } };
