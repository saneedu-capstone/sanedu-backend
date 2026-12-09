import { Router } from 'express';
import { requireAuth, requireRole } from '../../middlewares/auth.js';
import { userRateLimit } from '../../middlewares/user-rate-limit.js';
import * as controller from './controller.js';

export const studentRouter = Router();

studentRouter.use(requireAuth, requireRole('student'), userRateLimit);
studentRouter.get('/questions', controller.listQuestions);
studentRouter.post('/sessions', controller.createSession);
studentRouter.get('/sessions/:id/answers', controller.getAnswers);
studentRouter.put('/sessions/:id/answers', controller.saveAnswers);
studentRouter.post('/sessions/:id/submit', controller.submitSession);
studentRouter.get('/results/me', controller.getResult);
