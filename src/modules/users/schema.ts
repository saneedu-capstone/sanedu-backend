import { z } from 'zod';

export const listUsersSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  page_size: z.coerce.number().int().positive().max(100).default(20),
  role: z.enum(['student', 'consultant']).optional(),
  q: z.string().trim().min(1).max(150).optional(),
});

export const userIdParamSchema = z.object({
  id: z.string().uuid(),
});

export const createUserSchema = z.object({
  email: z.email().max(150),
  password: z.string().min(8).max(128),
  role: z.enum(['student', 'consultant']),
  full_name: z.string().trim().min(1).max(150).optional(),
});

export const updateUserSchema = z.object({
  email: z.email().max(150).optional(),
  password: z.string().min(8).max(128).optional(),
  role: z.enum(['student', 'consultant']).optional(),
  full_name: z.string().trim().min(1).max(150).optional(),
});

export type ListUsersInput = z.infer<typeof listUsersSchema>;
export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
