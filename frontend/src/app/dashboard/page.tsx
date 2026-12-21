import type { Metadata } from "next";
import Link from "next/link";
import { FileText, FolderOpen, SquarePen } from "lucide-react";
import { apiGet, hasPerm } from "@/lib/api";
import { requireDashboard } from "@/lib/guards";
import { timeAgo } from "@/lib/format";
import type { DashboardStats } from "@/lib/types";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { ButtonLink, EmptyState } from "@/components/ui";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardHome() {
  const me = await requireDashboard();
  const stats = await apiGet<DashboardStats>("/dashboard/stats/", { auth: true });
  const canAdd = hasPerm(me, "blogs.add_blog");
  const canEdit = hasPerm(me, "blogs.change_blog");

  const stat = (label: string, value: number, href: string, cta: string, Icon: typeof FolderOpen, show: boolean) => (
    <div className="rounded-[var(--radius-card)] border border-line bg-surface p-6">
      <div className="flex items-center justify-between">
        <p className="font-ui text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
        <Icon size={16} className="text-brand-ink" aria-hidden />
      </div>
      <div className="mt-3 flex items-end justify-between">
        <p className="text-5xl font-extrabold leading-none">{value}</p>
        {show && (
          <Link href={href} className="font-ui text-sm font-bold text-[#495057] hover:text-ink">
            {cta}
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <>
      <PageHeader
        title="Dashboard Overview"
        subtitle={
          <>
            Logged in as <strong className="text-ink">{me.full_name}</strong> · {me.role}
          </>
        }
        actions={
          canAdd && (
            <ButtonLink href="/dashboard/posts/new">
              <SquarePen size={15} /> New Post
            </ButtonLink>
          )
        }
      />

      <div className="grid gap-5 sm:grid-cols-2">
        {stat("All categories", stats.category_count, "/dashboard/categories", "Manage categories", FolderOpen, hasPerm(me, "blogs.view_category"))}
        {stat("All posts", stats.blogs_count, "/dashboard/posts", "View all posts", FileText, hasPerm(me, "blogs.view_blog"))}
      </div>

      <div className="mb-4 mt-10 flex items-center justify-between border-b border-line pb-3">
        <h2 className="text-xl">Recent Editorial Activity</h2>
        {hasPerm(me, "blogs.view_blog") && (
          <Link href="/dashboard/posts" className="font-ui text-sm font-bold text-muted hover:text-ink">
            Open Posts Table
          </Link>
        )}
      </div>
      {stats.recent_posts.length === 0 ? (
        <EmptyState title="No posts yet">Create your first article to see activity here.</EmptyState>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line">
          {stats.recent_posts.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-4 px-6 py-4">
              <div className="min-w-0">
                <p className="truncate font-ui text-sm font-extrabold">{p.title}</p>
                <p className="mt-1 text-xs text-muted">
                  {[p.status, p.category.name, p.is_featured ? "Featured" : null, timeAgo(p.updated_at)].filter(Boolean).join(" · ")}
                </p>
              </div>
              {canEdit && (
                <ButtonLink href={`/dashboard/posts/${p.id}/edit`} variant="outline" size="sm">
                  Edit
                </ButtonLink>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
