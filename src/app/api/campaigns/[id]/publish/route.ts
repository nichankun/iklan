import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { transitionCampaignAction } from "@/actions/campaigns";

export async function POST(_request: Request, { params }: RouteContext<"/api/campaigns/[id]/publish">) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const result = await transitionCampaignAction(id, "PUBLISHED");

  if (result?.error) {
    return NextResponse.json({ error: result.error }, { status: 409 });
  }

  return NextResponse.json({ success: true });
}
