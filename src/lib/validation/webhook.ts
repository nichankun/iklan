import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

/**
 * Verifies an HMAC-SHA256 webhook signature. `secretEnvVar` names the env
 * var holding the per-provider webhook secret so callers never hardcode it.
 */
export function verifyWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  secret: string | undefined
): boolean {
  if (!signatureHeader || !secret) return false;

  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const expectedBuf = Buffer.from(expected, "hex");
  const givenBuf = Buffer.from(signatureHeader.replace(/^sha256=/, ""), "hex");

  if (expectedBuf.length !== givenBuf.length) return false;
  return timingSafeEqual(expectedBuf, givenBuf);
}

export const conversionWebhookSchema = z.object({
  trackingCode: z.string().trim().min(1).max(32).optional(),
  clickId: z.uuid().optional(),
  campaignId: z.uuid().optional(),
  payout: z.number().nonnegative(),
  currency: z.string().trim().length(3).default("IDR"),
  status: z.enum(["PENDING", "APPROVED", "REJECTED"]).default("PENDING"),
  convertedAt: z.coerce.date().optional(),
  // Used to guarantee idempotency: retried deliveries must not double-count.
  eventId: z.string().trim().min(1).max(255),
});
