import 'dotenv/config';
import { required } from './required.js';

export const env = {
  aiServiceApiKey: process.env.AI_SERVICE_API_KEY,
  aiServiceUrl: process.env.AI_SERVICE_URL,
  consultantEmail: process.env.CONSULTANT_EMAIL,
  consultantPassword: process.env.CONSULTANT_PASSWORD,
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:3000',
  databaseUrl: required('DATABASE_URL'),
  jwtSecret: required('JWT_SECRET'),
  port: Number(process.env.PORT ?? 5000),
};
