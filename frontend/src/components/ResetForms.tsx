"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { clientApi, ClientApiError } from "@/lib/client";
import { Button, Field, inputClass } from "./ui";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await clientApi("auth/password-reset", { method: "POST", json: { email } });
      setSent(true);
    } catch (err) {
      setError(err instanceof ClientApiError ? err.fields.email ?? err.message : "Could not send the email.");
    } finally {
      setBusy(false);
    }
  }

  if (sent)
    return (
      <div className="space-y-4 text-center">
        <p className="rounded-lg bg-surface px-4 py-3 text-sm leading-relaxed">
          If an account uses <strong>{email}</strong>, a reset link is on its way. It works once and expires in 3 days.
        </p>
        <Link href="/login" className="inline-block font-ui text-sm font-bold underline decoration-brand decoration-2 underline-offset-4">
          Back to sign in
        </Link>
      </div>
    );

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Field label="Email Address" htmlFor="email" error={error}>
        <input id="email" type="email" autoComplete="email" required className={inputClass} placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      <Button className="w-full" size="lg" disabled={busy || !email}>
        {busy ? "Sending…" : "Send reset link"}
      </Button>
      <p className="border-t border-line pt-5 text-center text-sm text-muted">
        Remembered it?{" "}
        <Link href="/login" className="font-bold text-ink underline decoration-line underline-offset-4 hover:decoration-ink">
          Sign in
        </Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm() {
  const sp = useSearchParams();
  const uid = sp.get("uid") ?? "";
  const token = sp.get("token") ?? "";
  const [f, setF] = useState({ new_password: "", confirm_password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!uid || !token)
    return (
      <p className="text-center text-sm text-muted">
        This reset link is incomplete.{" "}
        <Link href="/forgot-password" className="font-bold text-ink underline decoration-brand decoration-2 underline-offset-4">
          Request a new one
        </Link>
        .
      </p>
    );

  if (done)
    return (
      <div className="space-y-4 text-center">
        <p className="rounded-lg bg-surface px-4 py-3 text-sm">Your password is updated. Sign in with the new one.</p>
        <Link href="/login" className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-brand font-ui text-sm font-bold hover:bg-brand-hover">
          Go to sign in
        </Link>
      </div>
    );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      await clientApi("auth/password-reset/confirm", { method: "POST", json: { uid, token, ...f } });
      setDone(true);
    } catch (err) {
      setErrors(err instanceof ClientApiError ? { ...err.fields, ...(typeof err.data?.detail === "string" ? { detail: err.data.detail } : {}) } : { detail: "Could not reset the password." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {errors.detail && (
        <p role="alert" className="rounded-lg border border-danger/25 bg-danger-soft px-3 py-2 text-sm font-semibold text-danger">
          {errors.detail}{" "}
          <Link href="/forgot-password" className="underline">
            Request a new link
          </Link>
        </p>
      )}
      <Field label="New password" htmlFor="new_password" error={errors.new_password}>
        <input id="new_password" type="password" autoComplete="new-password" className={inputClass} value={f.new_password} onChange={(e) => setF({ ...f, new_password: e.target.value })} />
      </Field>
      <Field label="Confirm new password" htmlFor="confirm_password" error={errors.confirm_password}>
        <input id="confirm_password" type="password" autoComplete="new-password" className={inputClass} value={f.confirm_password} onChange={(e) => setF({ ...f, confirm_password: e.target.value })} />
      </Field>
      <Button className="w-full" size="lg" disabled={busy}>
        {busy ? "Saving…" : "Update password"}
      </Button>
    </form>
  );
}
