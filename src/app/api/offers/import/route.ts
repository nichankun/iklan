import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { importOffersAction } from "@/actions/offers";

/**
 * Accepts a batch of offers already fetched by the caller from an
 * affiliate network's official API/export. This route never fetches or
 * scrapes third-party sites itself.
 */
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

  const result = await importOffersAction(body);

  if (result.error) {
    return NextResponse.json({ error: result.error }, { status: 422 });
  }

  return NextResponse.json({ imported: result.imported }, { status: 201 });
}
