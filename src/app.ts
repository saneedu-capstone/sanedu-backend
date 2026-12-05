import express from 'express';
import { errorHandler } from './middlewares/error-handler.js';
import { apiRouter } from './routes/index.js';

export const app = express();

app.use(express.json({ limit: '16kb' }));
app.get('/health', (_request, response) => response.json({ status: 'ok' }));
app.use('/api', apiRouter);
app.use(errorHandler);
