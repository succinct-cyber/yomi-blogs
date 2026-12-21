"use client";
import { useEffect, useState } from "react";
import { authApi, ClientApiError } from "@/lib/client";

const COOLDOWN = 30;

/** "Resend email" with a short cooldown so it can't be hammered. */
export function ResendVerification({ email, className = "" }: { email: string; className?: string }) {
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function resend() {
    setBusy(true);
    setMsg("");
    try {
      await authApi("resend", { email });
      setMsg("A new link is on its way.");
      setWait(COOLDOWN);
    } catch (err) {
      setMsg(err instanceof ClientApiError ? err.message : "Could not resend the email.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={className}>
      <button type="button" onClick={resend} disabled={busy || wait > 0} className="font-ui text-sm font-bold underline decoration-brand decoration-2 underline-offset-4 disabled:cursor-not-allowed disabled:no-underline disabled:opacity-60">
        {wait > 0 ? `Resend in ${wait}s` : busy ? "Sending…" : "Resend email"}
      </button>
      {msg && <p role="status" className="mt-1.5 text-xs text-muted">{msg}</p>}
    </div>
  );
}