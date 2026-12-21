export function PageHeader({ title, subtitle, actions, badge }: { title: React.ReactNode; subtitle?: React.ReactNode; actions?: React.ReactNode; badge?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
      <div className="min-w-0">
        <h1 className="flex flex-wrap items-center gap-3 text-[1.75rem] leading-tight">
          {title}
          {badge}
        </h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatusPill({ status }: { status: "Draft" | "Published" }) {
  return (
    <span className={`inline-block rounded-full px-3 py-0.5 font-ui text-xs font-bold ${status === "Published" ? "bg-brand text-ink" : "border border-line bg-surface text-muted"}`}>
      {status}
    </span>
  );
}
