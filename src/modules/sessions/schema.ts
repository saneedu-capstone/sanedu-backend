import { z } from 'zod';

export const answersSchema = z.object({
  answers: z.array(z.object({
    question_id: z.number().int().positive(),
    value: z.number().int(),
  })).min(1).max(237).superRefine((answers, context) => {
    const questionIds = new Set<number>();

    for (const [index, answer] of answers.entries()) {
      if (questionIds.has(answer.question_id)) {
        context.addIssue({ code: 'custom', path: [index, 'question_id'], message: 'Question ID tidak boleh duplikat.' });
      }

      questionIds.add(answer.question_id);
    }
  }),
});

export type AnswersInput = z.infer<typeof answersSchema>;
