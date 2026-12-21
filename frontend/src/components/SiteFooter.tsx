import { OWNER_NAME, SITE_NAME } from "@/lib/constants";

export function SiteFooter({ label }: { label?: string }) {
  return (
    <footer className="mt-16 border-t border-line bg-surface">
      <div className="mx-auto flex max-w-[1180px] items-center justify-between gap-4 px-4 py-5 text-sm text-muted md:px-6">
        <p>
          {SITE_NAME} built by <span className="border-b border-ink font-bold text-ink">{OWNER_NAME}</span>
        </p>
        {label ? <p className="text-xs">{label}</p> : <a href="#top" className="text-xs hover:text-ink">Back to top</a>}
      </div>
    </footer>
  );
}
