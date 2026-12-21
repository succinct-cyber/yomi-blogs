import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { apiGet } from "@/lib/api";
import { requirePerm } from "@/lib/guards";
import type { AdminUser, Group, PermissionItem } from "@/lib/types";
import { UserForm } from "@/components/dashboard/UserForm";

export const metadata: Metadata = { title: "Edit user" };

export default async function EditUser({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const me = await requirePerm("auth.change_user", `/dashboard/users/${id}/edit`);
  const [user, groups, permissions] = await Promise.all([
    apiGet<AdminUser>(`/dashboard/users/${id}/`, { auth: true }),
    apiGet<Group[]>("/dashboard/groups/", { auth: true }),
    me.is_superuser ? apiGet<PermissionItem[]>("/dashboard/permissions/", { auth: true }) : Promise.resolve([]),
  ]);
  if (user.is_superuser && !me.is_superuser) redirect("/dashboard/users");
  return <UserForm key={user.id} user={user} groups={groups} permissions={permissions} actorIsSuperuser={me.is_superuser} />;
}
