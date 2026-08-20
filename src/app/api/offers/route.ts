import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { offers } from "@/db/database/schema";
import { getCurrentUser } from "@/lib/auth/session";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");

  const rows = status
    ? await db
        .select()
        .from(offers)
        .where(eq(offers.status, status as "ACTIVE" | "PAUSED" | "EXPIRED"))
        .orderBy(desc(offers.score))
        .limit(200)
    : await db.select().from(offers).orderBy(desc(offers.score)).limit(200);

  return NextResponse.json({ data: rows });
}
