import Link from "next/link";
import { Search } from "lucide-react";
import { getMe } from "@/lib/api";
import { ButtonLink } from "./ui";
import { Logo } from "./Logo";
import { UserMenu } from "./UserMenu";

export async function SiteHeader({ keyword = "" }: { keyword?: string }) {
  const me = await getMe();
  return (
    <header className="border-b border-line bg-white">
      <div className="mx-auto grid max-w-[1180px] grid-cols-[1fr_auto] items-center gap-x-4 gap-y-3 px-4 py-3 md:grid-cols-[1fr_minmax(0,440px)_1fr] md:px-6">
        <Logo />
        <form action="/search" role="search" className="order-3 col-span-2 flex gap-2 md:order-none md:col-span-1">
          <div className="relative min-w-0 flex-1">
            <Search size={16} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              name="keyword"
              defaultValue={keyword}
              type="search"
              aria-label="Search articles"
              placeholder="Search articles, topics, or authors..."
              className="h-10 w-full rounded-lg border border-line bg-surface pl-9 pr-3 text-sm focus:border-ink focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/60"
            />
          </div>
          <button className="h-10 rounded-lg bg-brand px-4 font-ui text-sm font-bold hover:bg-brand-hover">Search</button>
        </form>
        <div className="flex items-center justify-end gap-2">
          {me ? (
            <>
              {me.can_access_dashboard && (
                <Link href="/dashboard" className="hidden rounded-lg px-3 py-2 font-ui text-sm font-bold text-muted hover:text-ink sm:inline">
                  Dashboard
                </Link>
              )}
              <UserMenu me={me} />
            </>
          ) : (
            <>
              <ButtonLink href="/login" size="sm">
                Login
              </ButtonLink>
              <ButtonLink href="/register" size="sm" variant="outline">
                Register
              </ButtonLink>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
