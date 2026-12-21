import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { SITE_NAME } from "@/lib/constants";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-[#fafafa]">
      <div className="px-6 py-6">
        <Link href="/" className="inline-flex items-center gap-2 font-ui text-sm font-bold text-muted hover:text-ink">
          <ArrowLeft size={15} /> Back to {SITE_NAME}
        </Link>
      </div>
      <main className="flex flex-1 items-start justify-center px-4 pb-16 pt-4 sm:items-center sm:pt-0">{children}</main>
      <p className="pb-6 text-center text-xs text-muted">{SITE_NAME} · Modern Tech Editorial</p>
    </div>
  );
}
