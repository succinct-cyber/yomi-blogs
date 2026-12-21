"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { authApi, ClientApiError } from "@/lib/client";
import { safeNext } from "@/lib/format";
import type { Me } from "@/lib/types";
import { Button, Field, inputClass } from "./ui";
import { GoogleButton, OrDivider } from "./GoogleButton";
import { ResendVerification } from "./ResendVerification";
import { Mail } from "lucide-react";

function useAfterAuth() {
  const router = useRouter();
  const next = useSearchParams().get("next");
  return (user: Me) => {
    router.replace(safeNext(next, user.can_access_dashboard ? "/dashboard" : "/"));
    router.refresh();
  };
}

function FormError({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-lg border border-danger/25 bg-danger-soft px-3 py-2 text-sm font-semibold text-danger">
      {message}
    </p>
  );
}

function useGoogle(afterAuth: (u: Me) => void, setError: (m: string) => void) {
  return async (credential: string) => {
    setError("");
    try {
      const { user } = await authApi<{ user: Me }>("google", { credential });
      afterAuth(user);
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Google sign-in failed.");
    }
  };
}

export function LoginForm() {
  const afterAuth = useAfterAuth();
  const nextParam = useSearchParams().get("next");
  const [form, setForm] = useState({ username: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const onGoogle = useGoogle(afterAuth, setError);
  const [unverified, setUnverified] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setUnverified(null);
    try {
      const { user } = await authApi<{ user: Me }>("login", form);
      afterAuth(user);
    } catch (err) {
      if (err instanceof ClientApiError && err.status === 403 && err.data?.code === "email_not_verified") {
        setUnverified(String(err.data.email ?? ""));
      } else {
        setError(err instanceof ClientApiError ? err.message : "Could not sign in.");
      }
      setBusy(false);
    }
  }

  const registerHref = nextParam ? `/register?next=${encodeURIComponent(nextParam)}` : "/register";
  return (
    <>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <FormError message={error} />
        {unverified !== null && (
          <div role="alert" className="rounded-lg border border-brand bg-brand-soft px-3.5 py-3 text-sm">
            <p className="font-bold">Confirm your email to sign in</p>
            <p className="mt-1 text-[#5c4500]">
              We sent a link to {unverified ? <strong>{unverified}</strong> : "your email address"}. Click it, then sign in.
            </p>
            {unverified && <ResendVerification email={unverified} className="mt-2" />}
          </div>
        )}
        <Field label="Username" htmlFor="username">
          <input id="username" autoComplete="username" required className={inputClass} placeholder="Enter your username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
        </Field>
        <Field
          label="Password"
          htmlFor="password"
          aside={
            <Link href="/forgot-password" className="text-xs text-muted hover:text-ink">
              Forgot password?
            </Link>
          }
        >
          <input id="password" type="password" autoComplete="current-password" required className={inputClass} placeholder="Enter your password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </Field>
        <Button className="w-full" size="lg" disabled={busy || !form.username || !form.password}>
          {busy ? "Signing in…" : "Login"}
        </Button>
      </form>
      <OrDivider />
      <GoogleButton mode="signin" onCredential={onGoogle} onError={setError} />
      <p className="mt-6 border-t border-line pt-5 text-center text-sm text-muted">
        Don&apos;t have an account?{" "}
        <Link href={registerHref} className="font-bold text-ink underline decoration-line underline-offset-4 hover:decoration-ink">
          Create account
        </Link>
      </p>
    </>
  );
}

export function RegisterForm() {
  const afterAuth = useAfterAuth();
  const nextParam = useSearchParams().get("next");
  const [form, setForm] = useState({ username: "", email: "", password: "", confirm_password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const onGoogle = useGoogle(afterAuth, setError);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    setError("");
    if (form.password !== form.confirm_password) {
      setErrors({ confirm_password: "The two password fields didn't match." });
      return;
    }
    setBusy(true);
    try {
      const res = await authApi<{ email: string }>("register", form);
      setSentTo(res.email);
      setBusy(false);
    } catch (err) {
      if (err instanceof ClientApiError && Object.keys(err.fields).length) setErrors(err.fields);
      else setError(err instanceof ClientApiError ? err.message : "Could not create your account.");
      setBusy(false);
    }
  }

  const loginHref = nextParam ? `/login?next=${encodeURIComponent(nextParam)}` : "/login";
  
  if (sentTo)
    return (
      <div className="space-y-4 text-center" role="status">
        <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-brand-soft text-brand-ink">
          <Mail size={22} aria-hidden />
        </span>
        <h2 className="text-xl">Check your inbox</h2>
        <p className="text-sm leading-relaxed text-muted">
          We sent a confirmation link to <strong className="text-ink">{sentTo}</strong>. Click it to activate your account. The link works for 3 days.
        </p>
        <ResendVerification email={sentTo} />
        <p className="border-t border-line pt-5 text-sm text-muted">
          Wrong address?{" "}
          <button type="button" onClick={() => setSentTo(null)} className="font-bold text-ink underline decoration-line underline-offset-4 hover:decoration-ink">Start over</button>{" "}·{" "}
          <Link href={loginHref} className="font-bold text-ink underline decoration-line underline-offset-4 hover:decoration-ink">Sign in</Link>
        </p>
      </div>
    );

  return (
    <>
      <GoogleButton mode="signup" onCredential={onGoogle} onError={setError} />
      <OrDivider />
      <form onSubmit={submit} className="space-y-4" noValidate>
        <FormError message={error || errors.detail || ""} />
        <Field label="Username" htmlFor="username" error={errors.username}>
          <input id="username" autoComplete="username" required className={inputClass} placeholder="Choose a username" value={form.username} onChange={set("username")} />
        </Field>
        <Field label="Email Address" htmlFor="email" error={errors.email}>
          <input id="email" type="email" autoComplete="email" required className={inputClass} placeholder="you@example.com" value={form.email} onChange={set("email")} />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password}>
          <input id="password" type="password" autoComplete="new-password" required className={inputClass} placeholder="Create a strong password" value={form.password} onChange={set("password")} />
        </Field>
        <Field label="Confirm Password" htmlFor="confirm_password" error={errors.confirm_password}>
          <input id="confirm_password" type="password" autoComplete="new-password" required className={inputClass} placeholder="Re-enter your password" value={form.confirm_password} onChange={set("confirm_password")} />
        </Field>
        <Button className="w-full" size="lg" disabled={busy}>
          {busy ? "Creating account…" : "Create Account"}
        </Button>
      </form>
      <p className="mt-6 border-t border-line pt-5 text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href={loginHref} className="font-bold text-ink underline decoration-line underline-offset-4 hover:decoration-ink">
          Sign in
        </Link>
      </p>
    </>
  );
}
