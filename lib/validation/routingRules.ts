import { z } from "zod";
import { ticketCategorySchema } from "./tickets.ts";

export const upsertRoutingRuleSchema = z.object({
  category: ticketCategorySchema,
  technicianId: z.string().uuid(),
});
