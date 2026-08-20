import Link from "next/link";
import {
  LayoutDashboard,
  Tags,
  Megaphone,
  BarChart3,
  Link2,
  FileText,
  Plug,
  Settings,
} from "lucide-react";
import { logoutAction } from "@/actions/auth";
import { Button } from "@/components/ui/button";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/offers", label: "Offers", icon: Tags },
  { href: "/dashboard/campaigns", label: "Campaigns", icon: Megaphone },
  { href: "/dashboard/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/dashboard/tracking", label: "Tracking", icon: Link2 },
  { href: "/dashboard/landing-pages", label: "Landing Pages", icon: FileText },
  { href: "/dashboard/integrations", label: "Integrations", icon: Plug },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
] as const;

export function DashboardSidebar({ userName }: { userName: string }) {
  return (
    <aside className="bg-sidebar text-sidebar-foreground flex w-60 shrink-0 flex-col border-r border-sidebar-border p-4">
      <div className="mb-6 px-2">
        <span className="font-heading text-lg font-semibold">Iklan</span>
      </div>
      <nav className="flex flex-1 flex-col gap-1">
        {NAV_ITEMS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="hover:bg-sidebar-accent hover:text-sidebar-accent-foreground flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors"
          >
            <item.icon className="size-4" />
            {item.label}
          </Link>
        ))}
      </nav>
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-sidebar-border px-2 pt-4">
        <span className="text-muted-foreground truncate text-xs">{userName}</span>
        <form action={logoutAction}>
          <Button type="submit" variant="ghost" size="xs">
            Keluar
          </Button>
        </form>
      </div>
    </aside>
  );
}
