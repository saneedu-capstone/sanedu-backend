import { z } from 'zod';

export const listSessionsSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  page_size: z.coerce.number().int().positive().max(100).default(20),
  status: z.enum(['in_progress', 'scored', 'reviewed']).optional(),
  released: z.enum(['true', 'false']).optional(),
  q: z.string().trim().min(1).max(150).optional(),
  top_category: z.string().trim().min(1).max(20).optional(),
  major: z.string().trim().min(1).max(150).optional(),
  review_status: z.enum(['approved', 'edited', 'rejected', 'none']).optional(),
});

export const reviewSchema = z.discriminatedUnion('status', [
  z.object({ status: z.enum(['approved', 'edited']), final_text: z.string().trim().min(1).max(4000) }),
  z.object({ status: z.literal('rejected') }),
]);
