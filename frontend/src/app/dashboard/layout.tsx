import Link from "next/link";
import { redirect } from "next/navigation";
import { getMe, hasPerm } from "@/lib/api";
import { OWNER_NAME, SITE_NAME } from "@/lib/constants";
import { Logo } from "@/components/Logo";
import { Avatar } from "@/components/ui";
import { SidebarNav, type NavItem } from "@/components/dashboard/SidebarNav";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const me = await getMe();
  if (!me) redirect("/login?next=/dashboard");

  const items: NavItem[] = [];
  if (me.can_access_dashboard) items.push({ href: "/dashboard", label: "Dashboard", icon: "dashboard", exact: true });
  if (hasPerm(me, "auth.view_user")) items.push({ href: "/dashboard/users", label: "Users", icon: "users" });
  if (hasPerm(me, "blogs.view_category")) items.push({ href: "/dashboard/categories", label: "Categories", icon: "categories" });
  if (hasPerm(me, "blogs.view_blog")) items.push({ href: "/dashboard/posts", label: "Posts", icon: "posts" });
  items.push({ href: "/dashboard/profile", label: "Profile & Settings", icon: "profile" });

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between px-4 py-3 md:px-6">
          <Logo href="/dashboard" size={30} />
          <div className="flex items-center gap-4">
            <Link href="/" className="font-ui text-sm font-bold text-muted hover:text-ink">
              View Live Site
            </Link>
            <span className="hidden h-6 w-px bg-line sm:block" />
            <Link href="/dashboard/profile" className="flex items-center gap-2.5">
              <Avatar src={me.avatar} name={me.full_name} size={32} />
              <span className="hidden font-ui text-sm font-bold sm:inline">{me.full_name}</span>
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-[1280px] flex-1 grid-cols-[minmax(0,1fr)] gap-6 px-4 py-6 md:px-6 lg:grid-cols-[270px_minmax(0,1fr)]">
        <div className="min-w-0">
          <SidebarNav items={items} />
        </div>
        <main className="min-w-0 pb-10">{children}</main>
      </div>

      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between px-4 py-5 text-sm text-muted md:px-6">
          <p>
            {SITE_NAME} built by <span className="border-b border-ink font-bold text-ink">{OWNER_NAME}</span>
          </p>
          <p className="text-xs">Editorial Dashboard</p>
        </div>
      </footer>
    </div>
  );
}
