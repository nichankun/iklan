import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { campaigns, landingPages } from "@/db/database/schema";
import { requireUser } from "@/lib/auth/session";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default async function LandingPagesPage() {
  const user = await requireUser();

  const rows = await db
    .select({
      id: landingPages.id,
      slug: landingPages.slug,
      title: landingPages.title,
      publishedAt: landingPages.publishedAt,
      updatedAt: landingPages.updatedAt,
      campaignName: campaigns.name,
    })
    .from(landingPages)
    .innerJoin(campaigns, eq(landingPages.campaignId, campaigns.id))
    .where(eq(campaigns.userId, user.id))
    .orderBy(desc(landingPages.updatedAt));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-heading text-2xl font-semibold">Landing Pages</h1>
        <p className="text-muted-foreground text-sm">
          Landing page per campaign, terdiri dari section hero, problem, solution, benefits,
          social proof, FAQ, dan CTA.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Semua Landing Page ({rows.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {rows.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              Belum ada landing page. Buat landing page dari halaman detail campaign.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Judul</TableHead>
                  <TableHead>Campaign</TableHead>
                  <TableHead>Slug</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Diperbarui</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">{row.title}</TableCell>
                    <TableCell>{row.campaignName}</TableCell>
                    <TableCell className="text-muted-foreground">/{row.slug}</TableCell>
                    <TableCell>
                      <Badge variant={row.publishedAt ? "success" : "outline"}>
                        {row.publishedAt ? "Published" : "Draft"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {new Intl.DateTimeFormat("id-ID", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      }).format(row.updatedAt)}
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
