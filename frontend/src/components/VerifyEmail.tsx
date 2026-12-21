"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { authApi, ClientApiError } from "@/lib/client";
import type { Me } from "@/lib/types";
import { Button, Field, inputClass, Spinner } from "./ui";
import { ResendVerification } from "./ResendVerification";

type State = { status: "working" | "ok" | "error"; message?: string };

/** Opened from the emailed link: confirms the address, then signs the person in. */
export function VerifyEmail() {
  const token = useSearchParams().get("token");
  const router = useRouter();
  const started = useRef(false);
  const [state, setState] = useState<State>(token ? { status: "working" } : { status: "error", message: "This confirmation link is incomplete." });
  const [email, setEmail] = useState("");
  const [showResend, setShowResend] = useState(false);

  useEffect(() => {
    if (!token || started.current) return; // StrictMode runs effects twice in dev
    started.current = true;
    authApi<{ user: Me }>("verify", { token })
      .then(({ user }) => {
        setState({ status: "ok" });
        router.replace(user.can_access_dashboard ? "/dashboard" : "/");
        router.refresh();
      })
      .catch((err) => setState({ status: "error", message: err instanceof ClientApiError ? err.message : "Could not confirm your email." }));
  }, [token, router]);

  if (state.status === "working")
    return (
      <p className="flex items-center justify-center gap-2.5 py-6 text-sm text-muted" role="status">
        <Spinner /> Confirming your email…
      </p>
    );
  if (state.status === "ok")
    return <p className="rounded-lg bg-surface px-4 py-3 text-center text-sm" role="status">Email confirmed. Signing you in…</p>;

  return (
    <div className="space-y-4">
      <p role="alert" className="rounded-lg border border-danger/25 bg-danger-soft px-3 py-2 text-sm font-semibold text-danger">{state.message}</p>
      {showResend ? (
        <div className="space-y-3">
          <Field label="Email Address" htmlFor="email">
            <input id="email" type="email" autoComplete="email" className={inputClass} placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          {email && <ResendVerification email={email} />}
        </div>
      ) : (
        <Button type="button" className="w-full" size="lg" onClick={() => setShowResend(true)}>Send me a new link</Button>
      )}
      <p className="border-t border-line pt-5 text-center text-sm text-muted">
        Already confirmed?{" "}
        <Link href="/login" className="font-bold text-ink underline decoration-line underline-offset-4 hover:decoration-ink">Sign in</Link>
      </p>
    </div>
  );
}