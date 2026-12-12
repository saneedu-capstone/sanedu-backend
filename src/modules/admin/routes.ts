import { Router } from 'express';
import { requireAuth, requireRole } from '../../middlewares/auth.js';
import { userRateLimit } from '../../middlewares/user-rate-limit.js';
import * as controller from './controller.js';

export const adminRouter = Router();
adminRouter.use(requireAuth, requireRole('consultant'), userRateLimit);
adminRouter.get('/sessions', controller.list);
adminRouter.get('/sessions/:id', controller.detail);
adminRouter.post('/sessions/:id/regenerate', controller.regenerate);
adminRouter.post('/recommendations/:id/review', controller.review);
adminRouter.post('/sessions/:id/release', controller.release);
