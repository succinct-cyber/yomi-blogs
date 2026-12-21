"use client";
import { Button } from "@/components/ui";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-3xl">Something went wrong</h1>
      <p className="max-w-sm text-muted">We couldn’t load this page. The API may be restarting. Try again in a moment.</p>
      <Button onClick={reset}>Try again</Button>
    </main>
  );
}
