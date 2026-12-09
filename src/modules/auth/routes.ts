import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.js';
import { userRateLimit } from '../../middlewares/user-rate-limit.js';
import * as controller from './controller.js';

export const authRouter = Router();

authRouter.post('/register', controller.register);
authRouter.post('/login', controller.login);
authRouter.get('/me', requireAuth, userRateLimit, controller.me);
