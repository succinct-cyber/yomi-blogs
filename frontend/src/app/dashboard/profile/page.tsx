import type { Metadata } from "next";
import { requireUser } from "@/lib/guards";
import type { Me } from "@/lib/types";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { ProfileSettings } from "@/components/dashboard/ProfileSettings";

export const metadata: Metadata = { title: "Profile & settings" };

function permissionSummary(me: Me) {
  const has = (p: string) => me.is_superuser || me.permissions.includes(p);
  const labels = [
    has("blogs.add_blog") && "Publish Posts",
    has("blogs.change_category") && "Manage Categories",
    has("auth.change_user") && "Manage Users",
    has("blogs.delete_comment") && "Moderate Comments",
  ].filter(Boolean) as string[];
  return labels.length ? `Active staff permissions: ${labels.join(", ")}.` : "You can read articles and join the discussion. Staff permissions are assigned by a manager.";
}

function passwordNote(me: Me) {
  if (!me.has_usable_password) return "You signed in with Google. Set a password if you also want to log in with your username.";
  if (!me.password_changed_at) return "Keep your account secure with a strong passphrase.";
  const days = Math.floor((Date.now() - new Date(me.password_changed_at).getTime()) / 86_400_000);
  const when = days <= 0 ? "today" : days === 1 ? "1 day ago" : `${days} days ago`;
  return `Last password update ${when}. Keep your account secure with a strong passphrase.`;
}

export default async function ProfilePage() {
  const me = await requireUser("/dashboard/profile");
  return (
    <>
      <PageHeader title="Profile & Account Settings" subtitle="Manage your public author identity, login credentials, and editorial permissions." />
      <ProfileSettings me={me} passwordNote={passwordNote(me)} permissionSummary={permissionSummary(me)} />
    </>
  );
}
