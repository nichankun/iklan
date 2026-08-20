import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { campaigns, offers } from "@/db/database/schema";
import { requireUser } from "@/lib/auth/session";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const STATUS_VARIANT = {
  DRAFT: "outline",
  REVIEW: "warning",
  READY: "secondary",
  PUBLISHED: "default",
  RUNNING: "success",
  PAUSED: "warning",
  COMPLETED: "secondary",
} as const;

export default async function CampaignsPage() {
  const user = await requireUser();

  const rows = await db
    .select({
      id: campaigns.id,
      name: campaigns.name,
      status: campaigns.status,
      trafficSource: campaigns.trafficSource,
      budget: campaigns.budget,
      currency: campaigns.currency,
      offerName: offers.name,
    })
    .from(campaigns)
    .innerJoin(offers, eq(campaigns.offerId, offers.id))
    .where(eq(campaigns.userId, user.id))
    .orderBy(desc(campaigns.createdAt));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-heading text-2xl font-semibold">Campaigns</h1>
        <p className="text-muted-foreground text-sm">
          Implementasi offer pada sumber traffic tertentu, lengkap dengan budget dan lifecycle status.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Semua Campaign ({rows.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {rows.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              Belum ada campaign. Pilih offer dari halaman Offers untuk membuat campaign pertama.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Campaign</TableHead>
                  <TableHead>Offer</TableHead>
                  <TableHead>Traffic Source</TableHead>
                  <TableHead>Budget</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">{row.name}</TableCell>
                    <TableCell>{row.offerName}</TableCell>
                    <TableCell>{row.trafficSource}</TableCell>
                    <TableCell>
                      {new Intl.NumberFormat("id-ID", {
                        style: "currency",
                        currency: row.currency,
                        maximumFractionDigits: 0,
                      }).format(Number(row.budget))}
                    </TableCell>
                    <TableCell>
                      <Badge variant={STATUS_VARIANT[row.status]}>{row.status}</Badge>
                    </TableCell>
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
