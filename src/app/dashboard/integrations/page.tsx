import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { integrations } from "@/db/database/schema";
import { requireUser } from "@/lib/auth/session";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const STATUS_VARIANT = {
  CONNECTED: "success",
  DISCONNECTED: "outline",
  ERROR: "destructive",
} as const;

const PROVIDER_LABEL: Record<string, string> = {
  META: "Meta Ads",
  GOOGLE: "Google Ads",
  TIKTOK: "TikTok Ads",
  AFFILIATE_NETWORK: "Affiliate Network",
};

export default async function IntegrationsPage() {
  const user = await requireUser();

  const rows = await db
    .select({
      id: integrations.id,
      provider: integrations.provider,
      status: integrations.status,
      createdAt: integrations.createdAt,
      updatedAt: integrations.updatedAt,
    })
    .from(integrations)
    .where(eq(integrations.userId, user.id))
    .orderBy(desc(integrations.createdAt));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-heading text-2xl font-semibold">Integrations</h1>
        <p className="text-muted-foreground text-sm">
          Koneksi ke Meta/Google/TikTok Ads dan affiliate network. Kredensial disimpan
          terenkripsi (AES-256-GCM) dan tidak pernah ditampilkan di sini.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Semua Integration ({rows.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {rows.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              Belum ada integration yang terhubung.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Provider</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Terhubung Sejak</TableHead>
                  <TableHead>Terakhir Diperbarui</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">
                      {PROVIDER_LABEL[row.provider] ?? row.provider}
                    </TableCell>
                    <TableCell>
                      <Badge variant={STATUS_VARIANT[row.status]}>{row.status}</Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(
                        row.createdAt
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(
                        row.updatedAt
                      )}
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
