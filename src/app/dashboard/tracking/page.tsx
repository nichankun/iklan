import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { campaigns, clicks, trackingLinks } from "@/db/database/schema";
import { requireUser } from "@/lib/auth/session";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default async function TrackingPage() {
  const user = await requireUser();

  const rows = await db
    .select({
      id: trackingLinks.id,
      code: trackingLinks.code,
      destinationUrl: trackingLinks.destinationUrl,
      createdAt: trackingLinks.createdAt,
      campaignName: campaigns.name,
    })
    .from(trackingLinks)
    .innerJoin(campaigns, eq(trackingLinks.campaignId, campaigns.id))
    .where(eq(campaigns.userId, user.id))
    .orderBy(desc(trackingLinks.createdAt));

  const rowsWithClicks = await Promise.all(
    rows.map(async (row) => {
      const [clickRow] = await db
        .select({ count: sql<number>`count(*)` })
        .from(clicks)
        .where(eq(clicks.trackingCode, row.code));
      return { ...row, clickCount: Number(clickRow?.count ?? 0) };
    })
  );

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-heading text-2xl font-semibold">Tracking Links</h1>
        <p className="text-muted-foreground text-sm">
          Short link <code className="text-xs">/l/:code</code> yang mencatat klik sebelum
          redirect ke destination URL affiliate.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Semua Tracking Link ({rowsWithClicks.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {rowsWithClicks.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              Belum ada tracking link. Tracking link dibuat otomatis saat sebuah campaign
              dipublikasikan.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Kode</TableHead>
                  <TableHead>Campaign</TableHead>
                  <TableHead>Destination</TableHead>
                  <TableHead>Klik</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rowsWithClicks.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">
                      <code className="rounded bg-muted px-1.5 py-0.5 text-xs">/l/{row.code}</code>
                    </TableCell>
                    <TableCell>{row.campaignName}</TableCell>
                    <TableCell className="max-w-xs truncate text-muted-foreground">
                      {row.destinationUrl}
                    </TableCell>
                    <TableCell>{row.clickCount}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
