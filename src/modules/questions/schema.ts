import { z } from 'zod';

const questionFields = {
  number: z.number().int().positive().max(32767),
  category: z.string().trim().min(1).max(20),
  statement: z.string().trim().min(1),
};

export const questionIdParamSchema = z.object({
  id: z.coerce.number().int().positive().max(32767),
});

export const createQuestionSchema = z.object(questionFields);
export const updateQuestionSchema = z.object(questionFields).partial().refine((input) => Object.keys(input).length > 0, {
  message: 'Minimal satu field harus diisi.',
});

export type CreateQuestionInput = z.infer<typeof createQuestionSchema>;
export type UpdateQuestionInput = z.infer<typeof updateQuestionSchema>;
