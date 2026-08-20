import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { auditLogs, campaigns } from "@/db/database/schema";
import { getCurrentUser } from "@/lib/auth/session";
import { createCampaignSchema } from "@/lib/validation/campaign";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rows = await db
    .select()
    .from(campaigns)
    .where(eq(campaigns.userId, user.id))
    .orderBy(desc(campaigns.createdAt));

  return NextResponse.json({ data: rows });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createCampaignSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 422 });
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
    .returning();

  await db.insert(auditLogs).values({
    userId: user.id,
    action: "CAMPAIGN_CREATED",
    entityType: "campaign",
    entityId: campaign.id,
  });

  return NextResponse.json({ data: campaign }, { status: 201 });
}
