import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { auditLogs, campaigns } from "@/db/database/schema";
import { getCurrentUser } from "@/lib/auth/session";
import { updateCampaignSchema } from "@/lib/validation/campaign";

export async function GET(_request: Request, { params }: RouteContext<"/api/campaigns/[id]">) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const [campaign] = await db
    .select()
    .from(campaigns)
    .where(and(eq(campaigns.id, id), eq(campaigns.userId, user.id)))
    .limit(1);

  if (!campaign) {
    return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
  }

  return NextResponse.json({ data: campaign });
}

export async function PATCH(request: Request, { params }: RouteContext<"/api/campaigns/[id]">) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = updateCampaignSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 422 });
  }

  const data = parsed.data;

  const [campaign] = await db
    .update(campaigns)
    .set({
      ...(data.name !== undefined && { name: data.name }),
      ...(data.trafficSource !== undefined && { trafficSource: data.trafficSource }),
      ...(data.budget !== undefined && { budget: data.budget.toString() }),
      ...(data.dailyBudget !== undefined && { dailyBudget: data.dailyBudget.toString() }),
      ...(data.currency !== undefined && { currency: data.currency }),
      ...(data.targetCountries !== undefined && { targetCountries: data.targetCountries }),
      updatedAt: new Date(),
    })
    .where(and(eq(campaigns.id, id), eq(campaigns.userId, user.id)))
    .returning();

  if (!campaign) {
    return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
  }

  return NextResponse.json({ data: campaign });
}

export async function DELETE(_request: Request, { params }: RouteContext<"/api/campaigns/[id]">) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  const [deleted] = await db
    .delete(campaigns)
    .where(and(eq(campaigns.id, id), eq(campaigns.userId, user.id)))
    .returning({ id: campaigns.id });

  if (!deleted) {
    return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
  }

  await db.insert(auditLogs).values({
    userId: user.id,
    action: "CAMPAIGN_DELETED",
    entityType: "campaign",
    entityId: id,
  });

  return NextResponse.json({ success: true });
}
