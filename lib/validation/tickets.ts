import { z } from "zod";

export const ticketCategorySchema = z.enum(["HARDWARE", "SOFTWARE_ACCESS", "NETWORK_VPN", "EMAIL_M365", "OTHER"]);
export const urgencySchema = z.enum(["LOW", "MEDIUM", "HIGH"]);

export const createTicketSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().min(1).max(10_000),
  category: ticketCategorySchema,
  urgency: urgencySchema,
  linkedAssetId: z.string().uuid().optional().nullable(),
});

export const ticketQuerySchema = z.object({
  status: z.string().optional(),
  category: z.string().optional(),
  urgency: z.string().optional(),
  assignedTechnicianId: z.string().uuid().optional(),
  q: z.string().optional(),
});

export const statusUpdateSchema = z.object({
  status: z.enum(["IN_PROGRESS", "WAITING_ON_USER", "RESOLVED", "CLOSED"]),
});

export const reassignSchema = z.object({
  technicianId: z.string().uuid(),
});
