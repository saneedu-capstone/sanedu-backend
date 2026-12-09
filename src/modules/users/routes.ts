import { Router } from 'express';
import { requireAuth, requireRole } from '../../middlewares/auth.js';
import { userRateLimit } from '../../middlewares/user-rate-limit.js';
import * as controller from './controller.js';

export const usersRouter = Router();

usersRouter.use(requireAuth, requireRole('consultant'), userRateLimit);
usersRouter.get('/', controller.list);
usersRouter.get('/:id', controller.detail);
usersRouter.post('/', controller.create);
usersRouter.patch('/:id', controller.update);
usersRouter.delete('/:id', controller.remove);
