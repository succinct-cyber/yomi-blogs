import type { Metadata } from "next";
import Link from "next/link";
import { Pencil, Plus, Search } from "lucide-react";
import { apiGet, hasPerm } from "@/lib/api";
import { requirePerm } from "@/lib/guards";
import type { AdminUser, Paginated } from "@/lib/types";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { DeleteButton } from "@/components/ConfirmButton";
import { Pagination } from "@/components/PostCards";
import { ButtonLink, EmptyState, inputClass } from "@/components/ui";

export const metadata: Metadata = { title: "Users" };
const PAGE_SIZE = 20;

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ page?: string; search?: string }> }) {
  const me = await requirePerm("auth.view_user", "/dashboard/users");
  const sp = await searchParams;
  const page = Math.max(1, parseInt(sp.page ?? "1", 10) || 1);
  const search = (sp.search ?? "").trim();
  const data = await apiGet<Paginated<AdminUser>>("/dashboard/users/", { auth: true, searchParams: { page, page_size: PAGE_SIZE, search } });
  const canChange = hasPerm(me, "auth.change_user");
  const canDelete = hasPerm(me, "auth.delete_user");

  return (
    <>
      <PageHeader
        title="Users"
        subtitle="Create accounts and decide who can write, edit and manage."
        actions={
          hasPerm(me, "auth.add_user") && (
            <ButtonLink href="/dashboard/users/new">
              <Plus size={16} /> Add User
            </ButtonLink>
          )
        }
      />
      <form className="mb-4 flex gap-2" role="search">
        <div className="relative flex-1">
          <Search size={15} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input name="search" defaultValue={search} aria-label="Search users" placeholder="Search by name, username or email" className={`${inputClass} !h-10 !py-0 pl-9`} />
        </div>
        <button className="h-10 rounded-lg border border-line px-4 font-ui text-sm font-bold hover:bg-surface">Search</button>
      </form>

      {data.results.length === 0 ? (
        <EmptyState title="No users found">Try a different search.</EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-[var(--radius-card)] border border-line">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-line bg-surface font-ui text-[11px] uppercase tracking-wide text-muted">
              <tr>
                <th className="px-5 py-3 font-semibold">User</th>
                <th className="px-3 py-3 font-semibold">Email</th>
                <th className="px-3 py-3 font-semibold">Role</th>
                <th className="px-3 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.results.map((u) => {
                const locked = u.is_superuser && !me.is_superuser;
                return (
                  <tr key={u.id}>
                    <td className="px-5 py-3.5">
                      <p className="font-ui font-extrabold">{u.full_name}</p>
                      <p className="text-xs text-muted">@{u.username}</p>
                    </td>
                    <td className="px-3 py-3.5 text-[#495057]">{u.email || "—"}</td>
                    <td className="px-3 py-3.5 text-[#495057]">{u.role}</td>
                    <td className="px-3 py-3.5">
                      <span className={`rounded-full px-2.5 py-0.5 font-ui text-xs font-bold ${u.is_active ? "bg-brand-soft text-brand-ink" : "bg-surface text-muted"}`}>{u.is_active ? "Active" : "Inactive"}</span>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1">
                        {canChange && !locked && (
                          <Link href={`/dashboard/users/${u.id}/edit`} aria-label={`Edit ${u.username}`} className="rounded-md p-1.5 hover:bg-surface">
                            <Pencil size={16} />
                          </Link>
                        )}
                        {canDelete && !locked && u.id !== me.id && <DeleteButton path={`dashboard/users/${u.id}`} label={u.username} warning="This deletes the account, along with their posts and comments." />}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Pagination basePath="/dashboard/users" page={page} count={data.count} pageSize={PAGE_SIZE} params={search ? { search } : {}} />
    </>
  );
}
