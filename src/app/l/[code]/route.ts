import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { clicks, trackingLinks } from "@/db/database/schema";

function detectDevice(userAgent: string | null): string | undefined {
  if (!userAgent) return undefined;
  if (/mobile/i.test(userAgent)) return "mobile";
  if (/tablet/i.test(userAgent)) return "tablet";
  return "desktop";
}

/**
 * GET /l/:code
 *
 * create click_id -> save click -> redirect to the affiliate tracking URL.
 * Deliberately stores the minimum needed (no IP address is persisted).
 */
export async function GET(request: Request, { params }: RouteContext<"/l/[code]">) {
  const { code } = await params;

  const [link] = await db
    .select()
    .from(trackingLinks)
    .where(eq(trackingLinks.code, code))
    .limit(1);

  if (!link) {
    return NextResponse.json({ error: "Tracking link not found" }, { status: 404 });
  }

  const userAgent = request.headers.get("user-agent");
  const referrer = request.headers.get("referer");
  // Country is expected to arrive via a CDN/edge geo header (e.g. Vercel's
  // x-vercel-ip-country); fall back to unknown rather than trusting the client.
  const country = request.headers.get("x-vercel-ip-country");

  await db.insert(clicks).values({
    campaignId: link.campaignId,
    trackingCode: code,
    referrer,
    userAgent,
    country,
    device: detectDevice(userAgent),
  });

  return NextResponse.redirect(link.destinationUrl, { status: 302 });
}
