"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { auditLogs, offers } from "@/db/database/schema";
import { requireUser } from "@/lib/auth/session";
import {
  calculateOfferScore,
  normalizeCompetitionScore,
  normalizeConversionScore,
  normalizeEpcScore,
  normalizeGeoScore,
  normalizePayoutScore,
  normalizeStabilityScore,
  normalizeTrafficScore,
} from "@/lib/offers/scoring";
import { offerImportRequestSchema } from "@/lib/validation/offer";

export type ImportOffersState = {
  error?: string;
  imported?: number;
};

/**
 * Imports offers coming from an affiliate network's official API/export
 * (never scraped). Every offer is validated, scored, and upserted.
 */
export async function importOffersAction(
  input: unknown
): Promise<ImportOffersState> {
  const user = await requireUser();
  const parsed = offerImportRequestSchema.safeParse(input);

  if (!parsed.success) {
    return { error: "Data offer tidak valid: " + parsed.error.issues[0]?.message };
  }

  const { networkId, offers: incomingOffers } = parsed.data;

  // Highest payout in this batch is used as the normalization ceiling for
  // the payout sub-score (blueprint section 7).
  const maxPayout = Math.max(...incomingOffers.map((o) => o.payout), 1);

  let imported = 0;

  for (const offer of incomingOffers) {
    const payoutScore = normalizePayoutScore(offer.payout, maxPayout);
    const conversionScore = normalizeConversionScore(0); // populated once conversions sync in
    const epcScore = normalizeEpcScore(0, offer.currency);
    const trafficScore = normalizeTrafficScore(offer.allowedTraffic);
    const competitionScore = normalizeCompetitionScore(0);
    const geoScore = normalizeGeoScore(offer.geo);
    const stabilityScore = normalizeStabilityScore({
      startAt: offer.startAt ?? null,
      endAt: offer.endAt ?? null,
    });

    const score = calculateOfferScore({
      payoutScore,
      conversionScore,
      epcScore,
      trafficScore,
      competitionScore,
      geoScore,
      stabilityScore,
    });

    await db.insert(offers).values({
      networkId,
      advertiserId: offer.advertiserId,
      name: offer.name,
      description: offer.description,
      category: offer.category,
      vertical: offer.vertical,
      payout: offer.payout.toString(),
      currency: offer.currency,
      payoutType: offer.payoutType,
      geo: offer.geo,
      device: offer.device,
      allowedTraffic: offer.allowedTraffic,
      forbiddenTraffic: offer.forbiddenTraffic,
      trackingUrl: offer.trackingUrl,
      landingUrl: offer.landingUrl,
      status: offer.status,
      score,
      startAt: offer.startAt,
      endAt: offer.endAt,
    });

    imported += 1;
  }

  await db.insert(auditLogs).values({
    userId: user.id,
    action: "OFFERS_IMPORTED",
    entityType: "affiliate_network",
    entityId: networkId,
    metadata: { count: imported },
  });

  revalidatePath("/dashboard/offers");
  return { imported };
}

export async function pauseOfferAction(offerId: string) {
  const user = await requireUser();
  await db.update(offers).set({ status: "PAUSED", updatedAt: new Date() }).where(eq(offers.id, offerId));
  await db.insert(auditLogs).values({
    userId: user.id,
    action: "OFFER_PAUSED",
    entityType: "offer",
    entityId: offerId,
  });
  revalidatePath("/dashboard/offers");
}
