import Link from "next/link";
import { LayoutDashboard, LogOut, UserCog } from "lucide-react";
import type { Me } from "@/lib/types";
import { Avatar } from "./ui";
import { LogoutButton } from "./AuthButtons";

export function UserMenu({ me }: { me: Me }) {
  const item = "flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left font-ui text-sm font-semibold hover:bg-surface";
  return (
    <details className="group relative">
      <summary className="flex cursor-pointer list-none items-center gap-2.5 rounded-full py-1 pl-1 pr-3 hover:bg-surface [&::-webkit-details-marker]:hidden">
        <Avatar src={me.avatar} name={me.full_name} size={32} />
        <span className="hidden font-ui text-sm font-bold sm:inline">{me.full_name}</span>
      </summary>
      <div className="absolute right-0 z-30 mt-2 w-56 rounded-xl border border-line bg-white p-1.5 shadow-xl">
        <p className="px-3 pb-1.5 pt-1 text-xs text-muted">
          Signed in as <span className="font-bold text-ink">@{me.username}</span>
        </p>
        {me.can_access_dashboard && (
          <Link href="/dashboard" className={item}>
            <LayoutDashboard size={16} /> Dashboard
          </Link>
        )}
        <Link href="/dashboard/profile" className={item}>
          <UserCog size={16} /> Profile &amp; settings
        </Link>
        <LogoutButton className={`${item} text-danger`}>
          <LogOut size={16} /> Log out
        </LogoutButton>
      </div>
    </details>
  );
}
