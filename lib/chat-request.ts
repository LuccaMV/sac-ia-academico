import { z } from "zod";
import { CAMPUS_OPTIONS, isCourseOffered } from "@/lib/academic-context";

// Formato aceito pela rota /api/chat. Fica fora do arquivo da rota para poder ser testado.
const contextSchema = z
  .object({
    campus: z.enum(CAMPUS_OPTIONS),
    curso: z.string().min(1).max(80).optional(),
  })
  .refine((context) => !context.curso || isCourseOffered(context.campus, context.curso), {
    message: "Curso não oferecido no câmpus informado.",
  });

export const chatRequestSchema = z.object({
  conversationId: z.uuid(),
  message: z.string().trim().min(1).max(2000),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(8000),
      }),
    )
    .max(50)
    .default([]),
  context: contextSchema.optional(),
});

export type ChatRequest = z.infer<typeof chatRequestSchema>;
