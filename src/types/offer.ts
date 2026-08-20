export type PayoutType = "CPL" | "CPA" | "CPI" | "CPS" | "CPC";

export type OfferStatus = "ACTIVE" | "PAUSED" | "EXPIRED";

export type Offer = {
  id: string;

  networkId: string;
  advertiserId?: string | null;

  name: string;
  description: string;

  category?: string | null;
  vertical?: string | null;

  payout: number;
  currency: string;
  payoutType: PayoutType;

  geo: string[];
  device: string[];

  allowedTraffic: string[];
  forbiddenTraffic: string[];

  trackingUrl?: string | null;
  landingUrl?: string | null;

  status: OfferStatus;

  score?: number | null;
  conversionRate?: number | null;
  epc?: number | null;

  startAt?: Date | null;
  endAt?: Date | null;

  createdAt: Date;
  updatedAt: Date;
};

/** Grade bucket derived from a 0-100 score (blueprint section 7). */
export type OfferGrade = "Excellent" | "Good" | "Average" | "Poor";

export function scoreToGrade(score: number): OfferGrade {
  if (score >= 80) return "Excellent";
  if (score >= 60) return "Good";
  if (score >= 40) return "Average";
  return "Poor";
}
