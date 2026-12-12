import { Router } from 'express';
import { requireAuth, requireRole } from '../../middlewares/auth.js';
import { userRateLimit } from '../../middlewares/user-rate-limit.js';
import * as controller from './controller.js';

export const questionsRouter = Router();

questionsRouter.use(requireAuth, requireRole('consultant'), userRateLimit);
questionsRouter.get('/', controller.list);
questionsRouter.get('/:id', controller.detail);
questionsRouter.post('/', controller.create);
questionsRouter.patch('/:id', controller.update);
questionsRouter.delete('/:id', controller.remove);
