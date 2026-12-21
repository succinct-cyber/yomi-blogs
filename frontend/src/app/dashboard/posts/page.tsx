import type { Metadata } from "next";
import Link from "next/link";
import { CircleCheck, CircleX, Pencil, Plus, Search } from "lucide-react";
import { apiGet, hasPerm } from "@/lib/api";
import { requirePerm } from "@/lib/guards";
import type { DashboardPostRow, Paginated } from "@/lib/types";
import { PageHeader, StatusPill } from "@/components/dashboard/PageHeader";
import { DeleteButton } from "@/components/ConfirmButton";
import { Pagination } from "@/components/PostCards";
import { ButtonLink, EmptyState, inputClass } from "@/components/ui";

export const metadata: Metadata = { title: "Posts" };
const PAGE_SIZE = 20;

export default async function PostsPage({ searchParams }: { searchParams: Promise<{ page?: string; q?: string; status?: string }> }) {
  const me = await requirePerm("blogs.view_blog", "/dashboard/posts");
  const sp = await searchParams;
  const page = Math.max(1, parseInt(sp.page ?? "1", 10) || 1);
  const q = (sp.q ?? "").trim();
  const status = sp.status === "Draft" || sp.status === "Published" ? sp.status : "";
  const data = await apiGet<Paginated<DashboardPostRow>>("/dashboard/posts/", { auth: true, searchParams: { page, page_size: PAGE_SIZE, q, status } });
  const canAdd = hasPerm(me, "blogs.add_blog");
  const canChange = hasPerm(me, "blogs.change_blog");
  const canDelete = hasPerm(me, "blogs.delete_blog");

  return (
    <>
      <PageHeader
        title="All Posts"
        subtitle="Manage published articles, drafts, featured flags, and editorial ownership."
        actions={
          canAdd && (
            <ButtonLink href="/dashboard/posts/new">
              <Plus size={16} /> Add New
            </ButtonLink>
          )
        }
      />

      <form className="mb-4 flex flex-wrap gap-2" role="search">
        <div className="relative min-w-[200px] flex-1">
          <Search size={15} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input name="q" defaultValue={q} aria-label="Search posts" placeholder="Search by title or author" className={`${inputClass} !h-10 !py-0 pl-9`} />
        </div>
        <select name="status" defaultValue={status} aria-label="Filter by status" className={`${inputClass} !h-10 !w-auto !py-0`}>
          <option value="">All statuses</option>
          <option>Published</option>
          <option>Draft</option>
        </select>
        <button className="h-10 rounded-lg border border-line px-4 font-ui text-sm font-bold hover:bg-surface">Filter</button>
      </form>

      {data.results.length === 0 ? (
        <EmptyState title={q || status ? "No posts match these filters" : "No posts yet"}>{q || status ? "Clear the search or pick another status." : "Add your first article to get started."}</EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-[var(--radius-card)] border border-line">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-line bg-surface font-ui text-[11px] uppercase tracking-wide text-muted">
              <tr>
                <th className="w-12 px-5 py-3 font-semibold">#</th>
                <th className="px-3 py-3 font-semibold">Title</th>
                <th className="px-3 py-3 font-semibold">Category</th>
                <th className="px-3 py-3 font-semibold">Author</th>
                <th className="px-3 py-3 font-semibold">Status</th>
                <th className="px-3 py-3 text-center font-semibold">Featured</th>
                <th className="px-5 py-3 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.results.map((p, i) => (
                <tr key={p.id} className="hover:bg-surface/60">
                  <td className="px-5 py-3.5 text-xs text-muted">{(page - 1) * PAGE_SIZE + i + 1}</td>
                  <td className="max-w-[320px] px-3 py-3.5 font-ui font-extrabold">
                    {p.status === "Published" ? (
                      <Link href={`/blog/${p.slug}`} className="hover:underline">
                        {p.title}
                      </Link>
                    ) : (
                      p.title
                    )}
                  </td>
                  <td className="px-3 py-3.5 text-[#495057]">{p.category.name}</td>
                  <td className="px-3 py-3.5 text-[#495057]">{p.author.name}</td>
                  <td className="px-3 py-3.5">
                    <StatusPill status={p.status} />
                  </td>
                  <td className="px-3 py-3.5 text-center">
                    {p.is_featured ? <CircleCheck size={17} className="mx-auto text-brand-ink" aria-label="Featured" /> : <CircleX size={17} className="mx-auto text-muted" aria-label="Not featured" />}
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center justify-end gap-1">
                      {canChange && (
                        <Link href={`/dashboard/posts/${p.id}/edit`} aria-label={`Edit ${p.title}`} className="rounded-md p-1.5 hover:bg-surface">
                          <Pencil size={16} />
                        </Link>
                      )}
                      {canDelete && <DeleteButton path={`dashboard/posts/${p.id}`} label={p.title} warning="This permanently deletes the post and all of its comments." />}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination basePath="/dashboard/posts" page={page} count={data.count} pageSize={PAGE_SIZE} params={{ ...(q && { q }), ...(status && { status }) }} />
    </>
  );
}
