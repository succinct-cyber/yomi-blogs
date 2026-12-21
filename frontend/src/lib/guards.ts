import "server-only";
import { redirect } from "next/navigation";
import { getMe, hasPerm } from "./api";
import type { Me } from "./types";

/** Any signed-in user (used by the Profile page, which readers may open too). */
export async function requireUser(next = "/dashboard"): Promise<Me> {
  const me = await getMe();
  if (!me) redirect(`/login?next=${encodeURIComponent(next)}`);
  return me;
}

/** Editorial staff only: Manager / Editor groups, superusers, or anyone holding view permissions. */
export async function requireDashboard(next = "/dashboard"): Promise<Me> {
  const me = await requireUser(next);
  if (!me.can_access_dashboard) redirect("/dashboard/profile");
  return me;
}

export async function requirePerm(perm: string, next = "/dashboard"): Promise<Me> {
  const me = await requireDashboard(next);
  if (!hasPerm(me, perm)) redirect("/dashboard");
  return me;
}
