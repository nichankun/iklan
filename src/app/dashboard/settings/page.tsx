import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/database/schema";
import { requireUser } from "@/lib/auth/session";
import { logoutAction } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function SettingsPage() {
  const user = await requireUser();

  const [account] = await db
    .select({ name: users.name, email: users.email, createdAt: users.createdAt })
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-heading text-2xl font-semibold">Settings</h1>
        <p className="text-muted-foreground text-sm">Informasi akun kamu.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Akun</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <p className="text-muted-foreground text-xs uppercase tracking-wide">Nama</p>
              <p className="text-sm font-medium">{account?.name ?? "-"}</p>
            </div>
            <div>
              <p className="text-muted-foreground text-xs uppercase tracking-wide">Email</p>
              <p className="text-sm font-medium">{account?.email ?? "-"}</p>
            </div>
            <div>
              <p className="text-muted-foreground text-xs uppercase tracking-wide">
                Bergabung Sejak
              </p>
              <p className="text-sm font-medium">
                {account
                  ? new Intl.DateTimeFormat("id-ID", { dateStyle: "long" }).format(
                      account.createdAt
                    )
                  : "-"}
              </p>
            </div>
          </div>

          <form action={logoutAction} className="pt-2">
            <Button type="submit" variant="destructive">
              Keluar dari akun
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
