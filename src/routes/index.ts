import { Router } from 'express';
import { adminRouter } from '../modules/admin/routes.js';
import { authRouter } from '../modules/auth/routes.js';
import { questionsRouter } from '../modules/questions/routes.js';
import { studentRouter } from '../modules/sessions/routes.js';
import { usersRouter } from '../modules/users/routes.js';

export const apiRouter = Router();
apiRouter.use('/v1/auth', authRouter);
apiRouter.use('/v1/admin', adminRouter);
apiRouter.use('/v1/users', usersRouter);
apiRouter.use('/v1/admin/questions', questionsRouter);
apiRouter.use('/v1', studentRouter);
