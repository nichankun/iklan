import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { adStats, campaigns, conversions } from "@/db/database/schema";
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

export default async function AnalyticsPage() {
  const user = await requireUser();

  const userCampaigns = await db
    .select({ id: campaigns.id, name: campaigns.name, status: campaigns.status })
    .from(campaigns)
    .where(eq(campaigns.userId, user.id));

  const rows = await Promise.all(
    userCampaigns.map(async (campaign) => {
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

      return { id: campaign.id, name: campaign.name, status: campaign.status, metrics };
    })
  );

  const totalRevenue = rows.reduce((sum, r) => sum + r.metrics.revenue, 0);
  const totalSpend = rows.reduce((sum, r) => sum + r.metrics.adSpend, 0);
  const totalProfit = totalRevenue - totalSpend;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-heading text-2xl font-semibold">Analytics</h1>
        <p className="text-muted-foreground text-sm">
          CTR, CR, CPC, CPA, EPC, dan ROI per campaign berdasarkan data klik, konversi, dan ad spend
          yang tercatat.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Total Revenue" value={formatIDR(totalRevenue)} />
        <StatCard label="Total Ad Spend" value={formatIDR(totalSpend)} />
        <StatCard
          label="Total Profit"
          value={formatIDR(totalProfit)}
          tone={totalProfit >= 0 ? "positive" : "negative"}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Metrics per Campaign ({rows.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {rows.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              Belum ada campaign untuk dianalisis. Buat campaign dari halaman Offers terlebih
              dahulu.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Campaign</TableHead>
                  <TableHead>CTR</TableHead>
                  <TableHead>CR</TableHead>
                  <TableHead>CPC</TableHead>
                  <TableHead>CPA</TableHead>
                  <TableHead>EPC</TableHead>
                  <TableHead>Revenue</TableHead>
                  <TableHead>Profit</TableHead>
                  <TableHead>ROI</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">{row.name}</TableCell>
                    <TableCell>{row.metrics.ctr}%</TableCell>
                    <TableCell>{row.metrics.conversionRate}%</TableCell>
                    <TableCell>{formatIDR(row.metrics.cpc)}</TableCell>
                    <TableCell>{formatIDR(row.metrics.cpa)}</TableCell>
                    <TableCell>{formatIDR(row.metrics.epc)}</TableCell>
                    <TableCell>{formatIDR(row.metrics.revenue)}</TableCell>
                    <TableCell className={row.metrics.profit >= 0 ? "text-emerald-600" : "text-destructive"}>
                      {formatIDR(row.metrics.profit)}
                    </TableCell>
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
