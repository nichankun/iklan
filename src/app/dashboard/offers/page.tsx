import { desc } from "drizzle-orm";
import { db } from "@/db";
import { offers } from "@/db/database/schema";
import { requireUser } from "@/lib/auth/session";
import { gradeForScore } from "@/lib/offers/scoring";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const GRADE_VARIANT = {
  Excellent: "success",
  Good: "default",
  Average: "warning",
  Poor: "destructive",
} as const;

const STATUS_VARIANT = {
  ACTIVE: "success",
  PAUSED: "warning",
  EXPIRED: "destructive",
} as const;

export default async function OffersPage() {
  await requireUser();

  const allOffers = await db
    .select()
    .from(offers)
    .orderBy(desc(offers.score))
    .limit(100);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-heading text-2xl font-semibold">Offers</h1>
        <p className="text-muted-foreground text-sm">
          Offer yang diimpor dari affiliate network resmi, diurutkan dari score tertinggi.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Semua Offer ({allOffers.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {allOffers.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              Belum ada offer. Import offer dari halaman Integrations melalui API resmi affiliate
              network.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Offer</TableHead>
                  <TableHead>Payout</TableHead>
                  <TableHead>GEO</TableHead>
                  <TableHead>Score</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {allOffers.map((offer) => {
                  const score = offer.score ?? 0;
                  const grade = gradeForScore(score);
                  return (
                    <TableRow key={offer.id}>
                      <TableCell className="font-medium">{offer.name}</TableCell>
                      <TableCell>
                        {new Intl.NumberFormat("id-ID", {
                          style: "currency",
                          currency: offer.currency,
                          maximumFractionDigits: 0,
                        }).format(Number(offer.payout))}
                      </TableCell>
                      <TableCell>{offer.geo.join(", ") || "-"}</TableCell>
                      <TableCell>
                        <Badge variant={GRADE_VARIANT[grade]}>
                          {score.toFixed(0)} · {grade}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={STATUS_VARIANT[offer.status]}>{offer.status}</Badge>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
