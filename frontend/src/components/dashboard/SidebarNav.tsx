"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, LogOut, Shapes, FileText, UserCog, Users } from "lucide-react";
import { LogoutButton } from "../AuthButtons";

const ICONS = { dashboard: LayoutDashboard, users: Users, categories: Shapes, posts: FileText, profile: UserCog };
export type NavItem = { href: string; label: string; icon: keyof typeof ICONS; exact?: boolean };

export function SidebarNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const row = "flex items-center gap-3 rounded-lg px-3.5 py-2.5 font-ui text-sm font-bold whitespace-nowrap";
  return (
    <nav aria-label="Dashboard" className="rounded-[var(--radius-card)] border border-line bg-surface p-2 lg:sticky lg:top-6">
      <ul className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
        {items.map(({ href, label, icon, exact }) => {
          const Icon = ICONS[icon];
          const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href}>
              <Link href={href} aria-current={active ? "page" : undefined} className={`${row} ${active ? "bg-brand text-ink" : "text-[#495057] hover:bg-white hover:text-ink"}`}>
                <Icon size={16} aria-hidden /> {label}
              </Link>
            </li>
          );
        })}
        <li className="lg:mt-1 lg:border-t lg:border-line lg:pt-1">
          <LogoutButton className={`${row} w-full text-[#495057] hover:bg-white hover:text-danger`}>
            <LogOut size={16} aria-hidden /> Logout
          </LogoutButton>
        </li>
      </ul>
    </nav>
  );
}
