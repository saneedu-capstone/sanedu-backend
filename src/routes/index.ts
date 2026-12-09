import { Router } from 'express';
import { adminRouter } from '../modules/admin/routes.js';
import { authRouter } from '../modules/auth/routes.js';
import { studentRouter } from '../modules/sessions/routes.js';

export const apiRouter = Router();
apiRouter.use('/v1/auth', authRouter);
apiRouter.use('/v1/admin', adminRouter);
apiRouter.use('/v1', studentRouter);
