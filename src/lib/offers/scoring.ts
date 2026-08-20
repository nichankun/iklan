import type { Offer, OfferGrade } from "@/types/offer";
import { scoreToGrade } from "@/types/offer";

/**
 * Weighted offer scoring per blueprint section 7.
 *
 *   payoutScore        30%
 *   conversionScore     25%
 *   epcScore             20%
 *   trafficScore         10%
 *   competitionScore      5%
 *   geoScore              5%
 *   stabilityScore        5%
 *
 * Every sub-score must already be normalized to the 0-100 range before
 * being passed in here - see the `normalize*` helpers below.
 */
export type OfferScoreInputs = {
  payoutScore: number;
  conversionScore: number;
  epcScore: number;
  trafficScore: number;
  competitionScore: number;
  geoScore: number;
  stabilityScore: number;
};

const WEIGHTS = {
  payoutScore: 0.3,
  conversionScore: 0.25,
  epcScore: 0.2,
  trafficScore: 0.1,
  competitionScore: 0.05,
  geoScore: 0.05,
  stabilityScore: 0.05,
} as const;

function clamp(value: number, min = 0, max = 100): number {
  return Math.min(max, Math.max(min, value));
}

export function calculateOfferScore(inputs: OfferScoreInputs): number {
  const total = (Object.keys(WEIGHTS) as (keyof OfferScoreInputs)[]).reduce(
    (sum, key) => sum + clamp(inputs[key]) * WEIGHTS[key],
    0
  );
  return Math.round(total * 100) / 100;
}

export function gradeForScore(score: number): OfferGrade {
  return scoreToGrade(clamp(score));
}

/** Normalizes payout against the best payout currently seen for the vertical. */
export function normalizePayoutScore(payout: number, maxPayoutInVertical: number): number {
  if (maxPayoutInVertical <= 0) return 0;
  return clamp((payout / maxPayoutInVertical) * 100);
}

export function normalizeConversionScore(conversionRatePercent: number): number {
  // A 10%+ conversion rate is treated as a perfect score.
  return clamp((conversionRatePercent / 10) * 100);
}

export function normalizeEpcScore(epc: number, currency = "IDR"): number {
  // Reference EPC ceiling per currency; extend as more currencies are added.
  const ceiling = currency === "IDR" ? 15000 : 1;
  if (ceiling <= 0) return 0;
  return clamp((epc / ceiling) * 100);
}

export function normalizeTrafficScore(allowedTraffic: string[]): number {
  // More allowed traffic sources = more flexibility = higher score.
  return clamp(allowedTraffic.length * 20);
}

export function normalizeCompetitionScore(activeCampaignsForOffer: number): number {
  // Fewer competing campaigns already running on this offer = higher score.
  return clamp(100 - activeCampaignsForOffer * 10);
}

export function normalizeGeoScore(geo: string[], targetGeoCount = 1): number {
  if (geo.length === 0) return 0;
  return clamp((targetGeoCount / geo.length) * 100);
}

export function normalizeStabilityScore(offer: Pick<Offer, "startAt" | "endAt">): number {
  if (!offer.endAt) return 100;
  const daysLeft = (offer.endAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24);
  if (daysLeft <= 0) return 0;
  // Offers with 30+ days remaining are considered fully stable.
  return clamp((daysLeft / 30) * 100);
}
