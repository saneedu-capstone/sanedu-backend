import { Router } from 'express';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import { authRouter } from '../modules/auth/routes.js';
import { studentRouter } from '../modules/sessions/routes.js';

export const apiRouter = Router();

apiRouter.use('/v1/auth', authRouter);
apiRouter.get('/v1/admin/sessions', requireAuth, requireRole('consultant'), (_request, response) => response.json({ items: [] }));
apiRouter.use('/v1', studentRouter);
