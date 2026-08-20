import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { campaigns, conversions, adStats } from "@/db/database/schema";
import { requireUser } from "@/lib/auth/session";
import { calculateCampaignMetrics } from "@/lib/analytics/metrics";
import { StatCard } from "@/components/dashboard/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

function formatIDR(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

export default async function DashboardPage() {
  const user = await requireUser();

  const userCampaigns = await db
    .select({ id: campaigns.id, name: campaigns.name })
    .from(campaigns)
    .where(eq(campaigns.userId, user.id));

  const campaignIds = userCampaigns.map((c) => c.id);

  const rows = campaignIds.length
    ? await Promise.all(
        campaignIds.map(async (campaignId) => {
          const [revenueRow] = await db
            .select({ revenue: sql<number>`coalesce(sum(${conversions.payout}), 0)` })
            .from(conversions)
            .where(
              and(eq(conversions.campaignId, campaignId), eq(conversions.status, "APPROVED"))
            );

          const [spendRow] = await db
            .select({
              spend: sql<number>`coalesce(sum(${adStats.spend}), 0)`,
              clicks: sql<number>`coalesce(sum(${adStats.clicks}), 0)`,
              impressions: sql<number>`coalesce(sum(${adStats.impressions}), 0)`,
            })
            .from(adStats)
            .where(eq(adStats.campaignId, campaignId));

          const [conversionCountRow] = await db
            .select({ count: sql<number>`count(*)` })
            .from(conversions)
            .where(
              and(eq(conversions.campaignId, campaignId), eq(conversions.status, "APPROVED"))
            );

          const metrics = calculateCampaignMetrics({
            impressions: Number(spendRow?.impressions ?? 0),
            clicks: Number(spendRow?.clicks ?? 0),
            approvedConversions: Number(conversionCountRow?.count ?? 0),
            revenue: Number(revenueRow?.revenue ?? 0),
            adSpend: Number(spendRow?.spend ?? 0),
          });

          return { id: campaignId, name: userCampaigns.find((c) => c.id === campaignId)?.name ?? "-", metrics };
        })
      )
    : [];

  const totalRevenue = rows.reduce((sum, r) => sum + r.metrics.revenue, 0);
  const totalSpend = rows.reduce((sum, r) => sum + r.metrics.adSpend, 0);
  const totalProfit = totalRevenue - totalSpend;

  const topCampaigns = [...rows].sort((a, b) => b.metrics.profit - a.metrics.profit).slice(0, 5);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-heading text-2xl font-semibold">Dashboard</h1>
        <p className="text-muted-foreground text-sm">Ringkasan performa seluruh campaign kamu.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Revenue" value={formatIDR(totalRevenue)} />
        <StatCard label="Ad Spend" value={formatIDR(totalSpend)} />
        <StatCard
          label="Profit"
          value={formatIDR(totalProfit)}
          tone={totalProfit >= 0 ? "positive" : "negative"}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Top Campaigns</CardTitle>
        </CardHeader>
        <CardContent>
          {topCampaigns.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              Belum ada campaign. Buat campaign pertama dari halaman Offers.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Campaign</TableHead>
                  <TableHead>Revenue</TableHead>
                  <TableHead>Cost</TableHead>
                  <TableHead>ROI</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topCampaigns.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">{row.name}</TableCell>
                    <TableCell>{formatIDR(row.metrics.revenue)}</TableCell>
                    <TableCell>{formatIDR(row.metrics.adSpend)}</TableCell>
                    <TableCell className={row.metrics.roi >= 0 ? "text-emerald-600" : "text-destructive"}>
                      {row.metrics.roi}%
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
