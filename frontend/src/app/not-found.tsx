import Link from "next/link";
import { ButtonLink } from "@/components/ui";
import { LogoMark } from "@/components/Logo";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <LogoMark size={52} />
      <h1 className="text-4xl">Page not found</h1>
      <p className="max-w-sm text-muted">The page you’re looking for doesn’t exist or was moved.</p>
      <div className="flex gap-2">
        <ButtonLink href="/">Back to home</ButtonLink>
        <Link href="/posts" className="inline-flex h-10 items-center rounded-lg border border-line px-4 font-ui text-sm font-bold hover:bg-surface">
          Browse articles
        </Link>
      </div>
    </main>
  );
}
