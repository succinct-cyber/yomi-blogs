"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { clientApi, ClientApiError } from "@/lib/client";
import { Button, inputClass } from "./ui";
import { useToast } from "./Toast";

const MAX = 250;

export function CommentForm({ slug, signedInAs }: { slug: string; signedInAs: string | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!signedInAs) {
    return (
      <div className="rounded-[var(--radius-card)] border border-line bg-white p-5">
        <p className="font-ui text-sm font-bold">Join the discussion</p>
        <p className="mt-1 text-sm text-muted">
          <Link href={`/login?next=${encodeURIComponent(pathname)}`} className="font-bold text-ink underline decoration-brand decoration-2 underline-offset-4">
            Sign in
          </Link>{" "}
          or{" "}
          <Link href={`/register`} className="font-bold text-ink underline decoration-brand decoration-2 underline-offset-4">
            create an account
          </Link>{" "}
          to leave a comment.
        </p>
      </div>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    setError("");
    try {
      await clientApi(`posts/${slug}/comments`, { method: "POST", json: { comment: text.trim() } });
      setText("");
      toast("Comment posted");
      router.refresh();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not post your comment.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="rounded-[var(--radius-card)] border border-line bg-white p-5">
      <label htmlFor="comment" className="font-ui text-sm font-bold">
        Add a comment
      </label>
      <textarea
        id="comment"
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={MAX}
        rows={3}
        placeholder="Share your thoughts or implementation notes..."
        className={`${inputClass} mt-2 resize-y bg-surface`}
      />
      {error && (
        <p className="mt-2 text-xs font-semibold text-danger" role="alert">
          {error}
        </p>
      )}
      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="text-xs text-muted">
          Signed in as <span className="font-bold text-ink">{signedInAs}</span> · {text.length}/{MAX}
        </p>
        <Button disabled={busy || !text.trim()}>Post comment</Button>
      </div>
    </form>
  );
}
