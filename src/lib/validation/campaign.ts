import { z } from "zod";

export const trafficSourceSchema = z.enum(["META", "GOOGLE", "TIKTOK", "YOUTUBE", "ORGANIC"]);

export const campaignStatusSchema = z.enum([
  "DRAFT",
  "REVIEW",
  "READY",
  "PUBLISHED",
  "RUNNING",
  "PAUSED",
  "COMPLETED",
]);

export const createCampaignSchema = z.object({
  offerId: z.uuid(),
  name: z.string().trim().min(1).max(255),
  trafficSource: trafficSourceSchema,
  budget: z.number().positive(),
  dailyBudget: z.number().positive().optional(),
  currency: z.string().trim().length(3).default("IDR"),
  targetCountries: z.array(z.string().trim().length(2)).min(1),
});

export const updateCampaignSchema = createCampaignSchema.partial();

export type CreateCampaignInput = z.infer<typeof createCampaignSchema>;
export type UpdateCampaignInput = z.infer<typeof updateCampaignSchema>;
