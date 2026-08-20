export type TrafficSource = "META" | "GOOGLE" | "TIKTOK" | "YOUTUBE" | "ORGANIC";

export type CampaignStatus =
  | "DRAFT"
  | "REVIEW"
  | "READY"
  | "PUBLISHED"
  | "RUNNING"
  | "PAUSED"
  | "COMPLETED";

export type Campaign = {
  id: string;

  offerId: string;
  userId: string;

  name: string;

  trafficSource: TrafficSource;

  budget: number;
  dailyBudget?: number | null;
  currency: string;

  targetCountries: string[];

  status: CampaignStatus;

  createdAt: Date;
  updatedAt: Date;
};

/** Allowed forward transitions for the campaign lifecycle (blueprint section 8). */
export const CAMPAIGN_STATUS_TRANSITIONS: Record<CampaignStatus, CampaignStatus[]> = {
  DRAFT: ["REVIEW"],
  REVIEW: ["READY", "DRAFT"],
  READY: ["PUBLISHED"],
  PUBLISHED: ["RUNNING"],
  RUNNING: ["PAUSED", "COMPLETED"],
  PAUSED: ["RUNNING", "COMPLETED"],
  COMPLETED: [],
};

export function canTransition(from: CampaignStatus, to: CampaignStatus): boolean {
  return CAMPAIGN_STATUS_TRANSITIONS[from]?.includes(to) ?? false;
}
