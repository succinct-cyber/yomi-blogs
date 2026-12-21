import type { Metadata } from "next";
import { apiGet } from "@/lib/api";
import { requirePerm } from "@/lib/guards";
import type { Group, PermissionItem } from "@/lib/types";
import { UserForm } from "@/components/dashboard/UserForm";

export const metadata: Metadata = { title: "Add user" };

export default async function NewUser() {
  const me = await requirePerm("auth.add_user", "/dashboard/users/new");
  const [groups, permissions] = await Promise.all([
    apiGet<Group[]>("/dashboard/groups/", { auth: true }),
    me.is_superuser ? apiGet<PermissionItem[]>("/dashboard/permissions/", { auth: true }) : Promise.resolve([]),
  ]);
  return <UserForm groups={groups} permissions={permissions} actorIsSuperuser={me.is_superuser} />;
}
