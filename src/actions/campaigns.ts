"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { auditLogs, campaigns } from "@/db/database/schema";
import { requireUser } from "@/lib/auth/session";
import { canTransition, type CampaignStatus } from "@/types/campaign";
import { createCampaignSchema } from "@/lib/validation/campaign";

export type CampaignActionState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  campaignId?: string;
};

export async function createCampaignAction(
  _prevState: CampaignActionState,
  formData: FormData
): Promise<CampaignActionState> {
  const user = await requireUser();

  const raw = {
    offerId: formData.get("offerId"),
    name: formData.get("name"),
    trafficSource: formData.get("trafficSource"),
    budget: Number(formData.get("budget")),
    dailyBudget: formData.get("dailyBudget")
      ? Number(formData.get("dailyBudget"))
      : undefined,
    currency: formData.get("currency") || "IDR",
    targetCountries: String(formData.get("targetCountries") ?? "")
      .split(",")
      .map((c) => c.trim())
      .filter(Boolean),
  };

  const parsed = createCampaignSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string" && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return { fieldErrors };
  }

  const data = parsed.data;

  const [campaign] = await db
    .insert(campaigns)
    .values({
      userId: user.id,
      offerId: data.offerId,
      name: data.name,
      trafficSource: data.trafficSource,
      budget: data.budget.toString(),
      dailyBudget: data.dailyBudget?.toString(),
      currency: data.currency,
      targetCountries: data.targetCountries,
      status: "DRAFT",
    })
    .returning({ id: campaigns.id });

  await db.insert(auditLogs).values({
    userId: user.id,
    action: "CAMPAIGN_CREATED",
    entityType: "campaign",
    entityId: campaign.id,
  });

  revalidatePath("/dashboard/campaigns");
  return { campaignId: campaign.id };
}

/** Moves a campaign through its lifecycle, rejecting any illegal transition. */
export async function transitionCampaignAction(campaignId: string, to: CampaignStatus) {
  const user = await requireUser();

  const [campaign] = await db
    .select({ status: campaigns.status })
    .from(campaigns)
    .where(and(eq(campaigns.id, campaignId), eq(campaigns.userId, user.id)))
    .limit(1);

  if (!campaign) {
    return { error: "Campaign tidak ditemukan" };
  }

  if (!canTransition(campaign.status, to)) {
    return { error: `Tidak bisa mengubah status dari ${campaign.status} ke ${to}` };
  }

  await db
    .update(campaigns)
    .set({ status: to, updatedAt: new Date() })
    .where(and(eq(campaigns.id, campaignId), eq(campaigns.userId, user.id)));

  await db.insert(auditLogs).values({
    userId: user.id,
    action: `CAMPAIGN_${to}`,
    entityType: "campaign",
    entityId: campaignId,
    metadata: { from: campaign.status, to },
  });

  revalidatePath("/dashboard/campaigns");
  return { success: true };
}

export async function pauseCampaignAction(campaignId: string) {
  return transitionCampaignAction(campaignId, "PAUSED");
}

export async function resumeCampaignAction(campaignId: string) {
  return transitionCampaignAction(campaignId, "RUNNING");
}
