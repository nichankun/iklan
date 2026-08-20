import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { adStats, campaigns, conversions } from "@/db/database/schema";
import { getCurrentUser } from "@/lib/auth/session";
import { calculateCampaignMetrics } from "@/lib/analytics/metrics";

export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/analytics/campaigns/[id]">
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  const [campaign] = await db
    .select({ id: campaigns.id, name: campaigns.name, status: campaigns.status })
    .from(campaigns)
    .where(and(eq(campaigns.id, id), eq(campaigns.userId, user.id)))
    .limit(1);

  if (!campaign) {
    return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
  }

  const [spendRow] = await db
    .select({
      spend: sql<number>`coalesce(sum(${adStats.spend}), 0)`,
      clicks: sql<number>`coalesce(sum(${adStats.clicks}), 0)`,
      impressions: sql<number>`coalesce(sum(${adStats.impressions}), 0)`,
    })
    .from(adStats)
    .where(eq(adStats.campaignId, campaign.id));

  const [conversionRow] = await db
    .select({
      count: sql<number>`count(*)`,
      revenue: sql<number>`coalesce(sum(${conversions.payout}), 0)`,
    })
    .from(conversions)
    .where(and(eq(conversions.campaignId, campaign.id), eq(conversions.status, "APPROVED")));

  const metrics = calculateCampaignMetrics({
    impressions: Number(spendRow?.impressions ?? 0),
    clicks: Number(spendRow?.clicks ?? 0),
    approvedConversions: Number(conversionRow?.count ?? 0),
    revenue: Number(conversionRow?.revenue ?? 0),
    adSpend: Number(spendRow?.spend ?? 0),
  });

  return NextResponse.json({ data: { campaignId: campaign.id, name: campaign.name, status: campaign.status, metrics } });
}
