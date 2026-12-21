"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { clientApi, ClientApiError } from "@/lib/client";
import type { Me } from "@/lib/types";
import { Avatar, Button, Field, inputClass } from "../ui";
import { Modal } from "../Modal";
import { useToast } from "../Toast";
import { ResendVerification } from "../ResendVerification";

const card = "rounded-[var(--radius-card)] border border-line bg-white p-6";

export function ProfileSettings({ me, passwordNote, permissionSummary }: { me: Me; passwordNote: string; permissionSummary: string }) {
  const router = useRouter();
  const toast = useToast();
  const photo = useRef<HTMLInputElement>(null);
  const [f, setF] = useState({ first_name: me.first_name, last_name: me.last_name, username: me.username, email: me.email, headline: me.headline, bio: me.bio });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);

  async function patch(data: FormData | Record<string, unknown>) {
    return data instanceof FormData ? clientApi<Me>("me", { method: "PATCH", form: data }) : clientApi<Me>("me", { method: "PATCH", json: data });
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      const updated = await patch(f);
      if (updated.pending_email) {
        // The address only changes once its owner clicks the emailed link; keep showing the confirmed one.
        setF((prev) => ({ ...prev, email: updated.email }));
        toast("Saved. Check your inbox to confirm the new email address.");
      } else {
        toast("Profile saved");
      }
      router.refresh();
    } catch (err) {
      if (err instanceof ClientApiError && Object.keys(err.fields).length) setErrors(err.fields);
      else toast("Could not save your profile.", "error");
    } finally {
      setBusy(false);
    }
  }

  async function uploadPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const body = new FormData();
    body.set("avatar", file);
    try {
      await patch(body);
      toast("Photo updated");
      router.refresh();
    } catch (err) {
      toast(err instanceof ClientApiError ? err.fields.avatar ?? err.message : "Could not upload the photo.", "error");
    }
  }

  async function toggleNotify(value: boolean) {
    try {
      await patch({ email_on_comment: value });
      router.refresh();
    } catch {
      toast("Could not update the setting.", "error");
    }
  }

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  return (
    <div className="space-y-5">
      <section className={`${card} flex flex-wrap items-center justify-between gap-4 bg-surface`}>
        <div className="flex items-center gap-4">
          <Avatar src={me.avatar} name={me.full_name} size={64} />
          <div>
            <p className="flex items-center gap-2.5 text-xl font-extrabold">
              {me.full_name}
              <span className="rounded-md bg-brand px-2.5 py-1 font-ui text-[11px] font-bold uppercase tracking-wide">{me.role}</span>
            </p>
            <p className="mt-0.5 text-xs text-muted">
              @{me.username} · {me.published_count} published {me.published_count === 1 ? "article" : "articles"}
            </p>
          </div>
        </div>
        <input ref={photo} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={uploadPhoto} aria-label="Choose a profile photo" />
        <Button variant="outline" onClick={() => photo.current?.click()}>
          Change Photo
        </Button>
      </section>

      <form onSubmit={saveProfile} className={card} noValidate>
        <h2 className="border-b border-line pb-3 text-xl">Account Information</h2>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <Field label="First Name" htmlFor="first_name" error={errors.first_name}>
            <input id="first_name" value={f.first_name} onChange={set("first_name")} className={inputClass} />
          </Field>
          <Field label="Last Name" htmlFor="last_name" error={errors.last_name}>
            <input id="last_name" value={f.last_name} onChange={set("last_name")} className={inputClass} />
          </Field>
          <Field label="Username" htmlFor="username" error={errors.username}>
            <input id="username" value={f.username} onChange={set("username")} className={inputClass} />
          </Field>
          <Field label="Email Address" htmlFor="email" error={errors.email}>
            <input id="email" type="email" value={f.email} onChange={set("email")} className={inputClass} />
          </Field>
        </div>
        <div className="mt-5 space-y-5">
          <Field label="Headline" htmlFor="headline" error={errors.headline} hint="Shown under your name on articles, e.g. “Lead Django Engineer”.">
            <input id="headline" maxLength={120} value={f.headline} onChange={set("headline")} className={inputClass} />
            {me.pending_email && (
              <div className="mt-2 rounded-lg border border-brand bg-brand-soft px-3 py-2.5 text-xs leading-relaxed text-[#5c4500]">
                Waiting for you to confirm <strong>{me.pending_email}</strong>. Until then your email stays <strong>{me.email || "unset"}</strong>.
                <ResendVerification email={me.pending_email} className="mt-1.5 text-ink" />
              </div>
            )}
          </Field>
          <Field label="Author Bio" htmlFor="bio" error={errors.bio} hint={`${f.bio.length}/500`}>
            <textarea id="bio" rows={3} maxLength={500} value={f.bio} onChange={set("bio")} className={inputClass} />
          </Field>
        </div>
        <div className="mt-5 flex justify-end border-t border-line pt-5">
          <Button disabled={busy}>{busy ? "Saving…" : "Save Profile"}</Button>
        </div>
      </form>

      <div className="grid gap-5 md:grid-cols-2">
        <section className={card}>
          <h2 className="text-xl">Password &amp; Security</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">{passwordNote}</p>
          <Button variant="outline" className="mt-4" onClick={() => setPwOpen(true)}>
            {me.has_usable_password ? "Update Password" : "Set Password"}
          </Button>
        </section>
        <section className={card}>
          <h2 className="text-xl">Roles &amp; Notifications</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">{permissionSummary}</p>
          <label className="mt-4 flex cursor-pointer items-center gap-2.5 font-ui text-sm font-bold">
            <input type="checkbox" defaultChecked={me.email_on_comment} onChange={(e) => toggleNotify(e.target.checked)} className="size-[18px] accent-ink" />
            Email me when readers comment
          </label>
        </section>
      </div>

      <PasswordModal open={pwOpen} onClose={() => setPwOpen(false)} needsCurrent={me.has_usable_password} />
    </div>
  );
}

function PasswordModal({ open, onClose, needsCurrent }: { open: boolean; onClose: () => void; needsCurrent: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [f, setF] = useState({ current_password: "", new_password: "", confirm_password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      await clientApi("me/password", { method: "POST", json: f });
      toast("Password updated");
      setF({ current_password: "", new_password: "", confirm_password: "" });
      onClose();
      router.refresh();
    } catch (err) {
      setErrors(err instanceof ClientApiError ? err.fields : { new_password: "Could not update the password." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={needsCurrent ? "Update password" : "Set a password"}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {needsCurrent && (
          <Field label="Current password" htmlFor="current_password" error={errors.current_password}>
            <input id="current_password" type="password" autoComplete="current-password" value={f.current_password} onChange={set("current_password")} className={inputClass} />
          </Field>
        )}
        <Field label="New password" htmlFor="new_password" error={errors.new_password}>
          <input id="new_password" type="password" autoComplete="new-password" value={f.new_password} onChange={set("new_password")} className={inputClass} />
        </Field>
        <Field label="Confirm new password" htmlFor="confirm_password" error={errors.confirm_password}>
          <input id="confirm_password" type="password" autoComplete="new-password" value={f.confirm_password} onChange={set("confirm_password")} className={inputClass} />
        </Field>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={busy}>{busy ? "Saving…" : "Save password"}</Button>
        </div>
      </form>
    </Modal>
  );
}
