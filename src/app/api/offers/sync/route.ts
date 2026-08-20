import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { campaigns, clicks, conversions, offers } from "@/db/database/schema";
import { getCurrentUser } from "@/lib/auth/session";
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

/** Recalculates every offer's score from real click/conversion performance. */
export async function POST() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const allOffers = await db.select().from(offers);
  const maxPayout = Math.max(...allOffers.map((o) => Number(o.payout)), 1);
  let updated = 0;

  for (const offer of allOffers) {
    const offerCampaigns = await db
      .select({ id: campaigns.id, status: campaigns.status })
      .from(campaigns)
      .where(eq(campaigns.offerId, offer.id));

    const campaignIds = offerCampaigns.map((c) => c.id);
    const activeCampaigns = offerCampaigns.filter((c) => c.status === "RUNNING").length;

    let totalClicks = 0;
    let totalApprovedConversions = 0;
    let totalRevenue = 0;

    for (const campaignId of campaignIds) {
      const [clickRow] = await db
        .select({ count: sql<number>`count(*)` })
        .from(clicks)
        .where(eq(clicks.campaignId, campaignId));
      totalClicks += Number(clickRow?.count ?? 0);

      const [conversionRow] = await db
        .select({
          count: sql<number>`count(*)`,
          revenue: sql<number>`coalesce(sum(${conversions.payout}), 0)`,
        })
        .from(conversions)
        .where(and(eq(conversions.campaignId, campaignId), eq(conversions.status, "APPROVED")));
      totalApprovedConversions += Number(conversionRow?.count ?? 0);
      totalRevenue += Number(conversionRow?.revenue ?? 0);
    }

    const conversionRatePercent = totalClicks > 0 ? (totalApprovedConversions / totalClicks) * 100 : 0;
    const epc = totalClicks > 0 ? totalRevenue / totalClicks : 0;

    const score = calculateOfferScore({
      payoutScore: normalizePayoutScore(Number(offer.payout), maxPayout),
      conversionScore: normalizeConversionScore(conversionRatePercent),
      epcScore: normalizeEpcScore(epc, offer.currency),
      trafficScore: normalizeTrafficScore(offer.allowedTraffic),
      competitionScore: normalizeCompetitionScore(activeCampaigns),
      geoScore: normalizeGeoScore(offer.geo),
      stabilityScore: normalizeStabilityScore(offer),
    });

    await db
      .update(offers)
      .set({
        score,
        conversionRate: conversionRatePercent,
        epc: epc.toString(),
        updatedAt: new Date(),
      })
      .where(eq(offers.id, offer.id));

    updated += 1;
  }

  return NextResponse.json({ updated });
}
