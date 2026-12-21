"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authApi } from "@/lib/client";

export function LogoutButton({ className = "", children = "Log out" }: { className?: string; children?: React.ReactNode }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      className={className}
      onClick={async () => {
        setBusy(true);
        await authApi("logout").catch(() => null);
        router.push("/");
        router.refresh();
      }}
    >
      {children}
    </button>
  );
}
