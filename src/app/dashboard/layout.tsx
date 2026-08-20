import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { DashboardSidebar } from "@/components/dashboard/sidebar";

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  return (
    <div className="flex flex-1">
      <DashboardSidebar userName={user.name} />
      <main className="flex-1 overflow-y-auto bg-zinc-50 p-8 dark:bg-black">{children}</main>
    </div>
  );
}
