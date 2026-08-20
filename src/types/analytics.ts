export type Click = {
  id: string;
  campaignId: string;
  trackingCode: string;
  timestamp: Date;
  referrer?: string | null;
  userAgent?: string | null;
  country?: string | null;
  device?: string | null;
};

export type ConversionStatus = "PENDING" | "APPROVED" | "REJECTED";

export type Conversion = {
  id: string;
  clickId?: string | null;
  campaignId: string;
  payout: number;
  currency: string;
  status: ConversionStatus;
  convertedAt: Date;
};

/** Raw inputs required to compute the full metrics set (blueprint section 24). */
export type CampaignMetricsInput = {
  impressions: number;
  clicks: number;
  approvedConversions: number;
  revenue: number;
  adSpend: number;
  trafficCost?: number;
  otherCost?: number;
};

export type CampaignMetrics = {
  ctr: number;
  conversionRate: number;
  cpc: number;
  cpa: number;
  epc: number;
  revenue: number;
  adSpend: number;
  profit: number;
  netProfit: number;
  roi: number;
};
