import type { CampaignMetrics, CampaignMetricsInput } from "@/types/analytics";

function safeDivide(numerator: number, denominator: number): number {
  if (!denominator) return 0;
  return numerator / denominator;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Computes the full campaign metrics set per blueprint section 24 (CTR, CR,
 * CPC, CPA, EPC) and section 15/34 (profit, ROI, net profit).
 *
 * Net profit always subtracts advertising cost, traffic cost, and other
 * costs from revenue - never just "number of ads run".
 */
export function calculateCampaignMetrics(input: CampaignMetricsInput): CampaignMetrics {
  const {
    impressions,
    clicks,
    approvedConversions,
    revenue,
    adSpend,
    trafficCost = 0,
    otherCost = 0,
  } = input;

  const ctr = round2(safeDivide(clicks, impressions) * 100);
  const conversionRate = round2(safeDivide(approvedConversions, clicks) * 100);
  const cpc = round2(safeDivide(adSpend, clicks));
  const cpa = round2(safeDivide(adSpend, approvedConversions));
  const epc = round2(safeDivide(revenue, clicks));

  const profit = round2(revenue - adSpend);
  const netProfit = round2(revenue - trafficCost - adSpend - otherCost);
  const roi = round2(safeDivide(profit, adSpend) * 100);

  return {
    ctr,
    conversionRate,
    cpc,
    cpa,
    epc,
    revenue: round2(revenue),
    adSpend: round2(adSpend),
    profit,
    netProfit,
    roi,
  };
}
