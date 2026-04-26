import { z } from "zod";

export const emptyBodySchema = z.object({}).strict();

export const createNoteSchema = z.object({
  title: z.string().min(1).max(512),
  content: z.string().min(1).max(10000)
});

export const updateNoteSchema = z
  .object({
    title: z.string().min(1).max(512).optional(),
    content: z.string().min(1).max(10000).optional()
  })
  .refine((value) => value.title !== undefined || value.content !== undefined, {
    message: "At least one field must be provided"
  });

export type CreateNoteInput = z.infer<typeof createNoteSchema>;
export type UpdateNoteInput = z.infer<typeof updateNoteSchema>;
