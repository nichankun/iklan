import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { offers } from "@/db/database/schema";
import { getCurrentUser } from "@/lib/auth/session";

export async function GET(_request: Request, { params }: RouteContext<"/api/offers/[id]">) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const [offer] = await db.select().from(offers).where(eq(offers.id, id)).limit(1);

  if (!offer) {
    return NextResponse.json({ error: "Offer not found" }, { status: 404 });
  }

  return NextResponse.json({ data: offer });
}
