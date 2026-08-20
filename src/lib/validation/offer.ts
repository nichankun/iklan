import { z } from "zod";

export const payoutTypeSchema = z.enum(["CPL", "CPA", "CPI", "CPS", "CPC"]);
export const offerStatusSchema = z.enum(["ACTIVE", "PAUSED", "EXPIRED"]);

/**
 * Shape of a single offer as returned by an affiliate network's official
 * API/export. Every field coming from the network is untrusted input and
 * must pass through this schema before touching the database.
 */
export const importedOfferSchema = z.object({
  networkId: z.uuid(),
  advertiserId: z.uuid().optional(),

  name: z.string().trim().min(1).max(255),
  description: z.string().trim().max(5000).default(""),

  category: z.string().trim().max(120).optional(),
  vertical: z.string().trim().max(120).optional(),

  payout: z.number().nonnegative(),
  currency: z.string().trim().length(3).default("IDR"),
  payoutType: payoutTypeSchema,

  geo: z.array(z.string().trim().length(2)).default([]),
  device: z.array(z.string().trim()).default([]),
  allowedTraffic: z.array(z.string().trim()).default([]),
  forbiddenTraffic: z.array(z.string().trim()).default([]),

  trackingUrl: z.url().optional(),
  landingUrl: z.url().optional(),

  status: offerStatusSchema.default("ACTIVE"),

  startAt: z.coerce.date().optional(),
  endAt: z.coerce.date().optional(),
});

export const offerImportRequestSchema = z.object({
  networkId: z.uuid(),
  offers: z.array(importedOfferSchema).min(1).max(500),
});

export type ImportedOffer = z.infer<typeof importedOfferSchema>;
