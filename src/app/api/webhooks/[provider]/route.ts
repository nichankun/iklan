import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { auditLogs, clicks, conversions, webhookEvents } from "@/db/database/schema";
import { conversionWebhookSchema, verifyWebhookSignature } from "@/lib/validation/webhook";

/**
 * POST /api/webhooks/:provider
 *
 * Find click_id -> find campaign -> save conversion -> update revenue.
 *
 * Never trust webhook input at face value:
 *   - signature is verified against a per-provider secret
 *   - every delivery is deduplicated via `webhook_events.idempotencyKey`
 *     so retried postbacks never create duplicate conversions
 */
export async function POST(request: Request, { params }: RouteContext<"/api/webhooks/[provider]">) {
  const { provider } = await params;

  const rawBody = await request.text();
  const signatureHeader =
    request.headers.get("x-webhook-signature") ?? request.headers.get("x-hub-signature-256");

  const secret = process.env[`WEBHOOK_SECRET_${provider.toUpperCase()}`];
  const signatureValid = verifyWebhookSignature(rawBody, signatureHeader, secret);

  if (!signatureValid) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  }

  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = conversionWebhookSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 422 });
  }

  const data = parsed.data;

  // Idempotency: if we've already recorded this exact event, acknowledge
  // without processing it a second time.
  const [existingEvent] = await db
    .select({ id: webhookEvents.id, processedAt: webhookEvents.processedAt })
    .from(webhookEvents)
    .where(eq(webhookEvents.idempotencyKey, data.eventId))
    .limit(1);

  if (existingEvent?.processedAt) {
    return NextResponse.json({ success: true, deduplicated: true });
  }

  if (!existingEvent) {
    await db.insert(webhookEvents).values({
      provider,
      idempotencyKey: data.eventId,
      payload: json as Record<string, unknown>,
      signatureValid,
    });
  }

  let campaignId = data.campaignId;
  let clickId = data.clickId ?? null;

  if (!campaignId && data.trackingCode) {
    const [click] = await db
      .select({ id: clicks.id, campaignId: clicks.campaignId })
      .from(clicks)
      .where(eq(clicks.trackingCode, data.trackingCode))
      .limit(1);

    if (click) {
      campaignId = click.campaignId;
      clickId = click.id;
    }
  }

  if (!campaignId) {
    return NextResponse.json(
      { error: "Could not resolve campaign from trackingCode/campaignId" },
      { status: 422 }
    );
  }

  await db.insert(conversions).values({
    clickId,
    campaignId,
    payout: data.payout.toString(),
    currency: data.currency,
    status: data.status,
    convertedAt: data.convertedAt ?? new Date(),
  });

  await db
    .update(webhookEvents)
    .set({ processedAt: new Date() })
    .where(eq(webhookEvents.idempotencyKey, data.eventId));

  await db.insert(auditLogs).values({
    action: "CONVERSION_RECEIVED",
    entityType: "campaign",
    entityId: campaignId,
    metadata: { provider, payout: data.payout, status: data.status },
  });

  return NextResponse.json({ success: true }, { status: 201 });
}
