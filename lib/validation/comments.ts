import { z } from "zod";

export const createCommentSchema = z.object({
  body: z.string().trim().min(1).max(10_000),
  visibility: z.enum(["PUBLIC", "INTERNAL"]).default("PUBLIC"),
});
