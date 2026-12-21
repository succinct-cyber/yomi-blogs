"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { clientApi, ClientApiError } from "@/lib/client";
import type { AdminUser, Group, PermissionItem } from "@/lib/types";
import { Button, Field, inputClass } from "../ui";
import { PageHeader } from "./PageHeader";
import { useToast } from "../Toast";

export function UserForm({ user, groups, permissions, actorIsSuperuser }: { user?: AdminUser; groups: Group[]; permissions: PermissionItem[]; actorIsSuperuser: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [f, setF] = useState({
    username: user?.username ?? "",
    email: user?.email ?? "",
    first_name: user?.first_name ?? "",
    last_name: user?.last_name ?? "",
    is_active: user?.is_active ?? true,
    is_staff: user?.is_staff ?? false,
    is_superuser: user?.is_superuser ?? false,
    groups: user?.groups ?? ([] as number[]),
    user_permissions: user?.user_permissions ?? ([] as number[]),
    password: "",
    confirm_password: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));
  const toggle = (k: "groups" | "user_permissions", id: number) => set(k, f[k].includes(id) ? f[k].filter((x) => x !== id) : [...f[k], id]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    const payload: Record<string, unknown> = { ...f };
    if (!f.password) {
      delete payload.password;
      delete payload.confirm_password;
    }
    if (!actorIsSuperuser) {
      delete payload.is_superuser;
      delete payload.user_permissions;
    }
    try {
      await clientApi(user ? `dashboard/users/${user.id}` : "dashboard/users", { method: user ? "PATCH" : "POST", json: payload });
      toast(user ? "User saved" : "User created");
      router.push("/dashboard/users");
      router.refresh();
    } catch (err) {
      if (err instanceof ClientApiError && Object.keys(err.fields).length) setErrors(err.fields);
      else toast(err instanceof ClientApiError ? err.message : "Could not save the user.", "error");
      setBusy(false);
    }
  }

  const check = "flex items-center gap-2.5 font-ui text-sm font-bold";
  return (
    <form onSubmit={submit} noValidate>
      <PageHeader title={user ? `Edit ${user.username}` : "Add User"} subtitle="Roles decide what this person can do in the dashboard." />
      <div className="space-y-6 rounded-[var(--radius-card)] border border-line p-6 sm:p-7">
        {errors.non_field_errors && <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm font-semibold text-danger">{errors.non_field_errors}</p>}
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Username" htmlFor="username" error={errors.username}>
            <input id="username" value={f.username} onChange={(e) => set("username", e.target.value)} className={inputClass} />
          </Field>
          <Field label="Email Address" htmlFor="email" error={errors.email}>
            <input id="email" type="email" value={f.email} onChange={(e) => set("email", e.target.value)} className={inputClass} />
          </Field>
          <Field label="First Name" htmlFor="first_name" error={errors.first_name}>
            <input id="first_name" value={f.first_name} onChange={(e) => set("first_name", e.target.value)} className={inputClass} />
          </Field>
          <Field label="Last Name" htmlFor="last_name" error={errors.last_name}>
            <input id="last_name" value={f.last_name} onChange={(e) => set("last_name", e.target.value)} className={inputClass} />
          </Field>
          <Field label={user ? "New Password" : "Password"} htmlFor="password" error={errors.password} hint={user ? "Leave blank to keep the current password." : undefined}>
            <input id="password" type="password" autoComplete="new-password" value={f.password} onChange={(e) => set("password", e.target.value)} className={inputClass} />
          </Field>
          <Field label="Confirm Password" htmlFor="confirm_password" error={errors.confirm_password}>
            <input id="confirm_password" type="password" autoComplete="new-password" value={f.confirm_password} onChange={(e) => set("confirm_password", e.target.value)} className={inputClass} />
          </Field>
        </div>

        <fieldset>
          <legend className="font-ui text-sm font-bold">Role</legend>
          <p className="mb-2 text-xs text-muted">Editors manage posts and categories. Managers can also manage users.</p>
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            {groups.map((g) => (
              <label key={g.id} className={check}>
                <input type="checkbox" className="size-[18px] accent-ink" checked={f.groups.includes(g.id)} onChange={() => toggle("groups", g.id)} /> {g.name}
              </label>
            ))}
            {groups.length === 0 && <p className="text-sm text-muted">No groups exist yet. Create Manager and Editor groups in the Django admin.</p>}
          </div>
        </fieldset>

        <fieldset className="flex flex-wrap gap-x-6 gap-y-2">
          <legend className="mb-2 font-ui text-sm font-bold">Status</legend>
          <label className={check}>
            <input type="checkbox" className="size-[18px] accent-ink" checked={f.is_active} onChange={(e) => set("is_active", e.target.checked)} /> Active
          </label>
          <label className={check}>
            <input type="checkbox" className="size-[18px] accent-ink" checked={f.is_staff} onChange={(e) => set("is_staff", e.target.checked)} /> Staff (Django admin access)
          </label>
          {actorIsSuperuser && (
            <label className={check}>
              <input type="checkbox" className="size-[18px] accent-ink" checked={f.is_superuser} onChange={(e) => set("is_superuser", e.target.checked)} /> Superuser
            </label>
          )}
        </fieldset>
        {errors.is_superuser && <p className="text-xs font-semibold text-danger">{errors.is_superuser}</p>}

        {actorIsSuperuser && permissions.length > 0 && (
          <details className="rounded-lg border border-line">
            <summary className="cursor-pointer px-4 py-3 font-ui text-sm font-bold">Individual permissions ({f.user_permissions.length} selected)</summary>
            <ul className="grid max-h-72 gap-1 overflow-y-auto border-t border-line p-3 sm:grid-cols-2">
              {permissions.map((p) => (
                <li key={p.id}>
                  <label className="flex items-start gap-2 text-xs">
                    <input type="checkbox" className="mt-0.5 accent-ink" checked={f.user_permissions.includes(p.id)} onChange={() => toggle("user_permissions", p.id)} /> {p.label}
                  </label>
                </li>
              ))}
            </ul>
          </details>
        )}

        <div className="flex items-center justify-end gap-3 border-t border-line pt-5">
          <Link href="/dashboard/users" className="font-ui text-sm font-bold text-muted hover:text-ink">
            Cancel
          </Link>
          <Button disabled={busy}>{busy ? "Saving…" : user ? "Save Changes" : "Create User"}</Button>
        </div>
      </div>
    </form>
  );
}
