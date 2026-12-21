import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { initials } from "@/lib/format";

type Variant = "primary" | "outline" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

export function buttonClass(variant: Variant = "primary", size: Size = "md", extra = "") {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-lg font-ui font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap";
  const sizes = { sm: "h-8 px-3 text-[13px]", md: "h-10 px-4 text-sm", lg: "h-11 px-5 text-sm" }[size];
  const variants = {
    primary: "bg-brand text-ink hover:bg-brand-hover",
    outline: "border border-line bg-white text-ink hover:bg-surface",
    ghost: "text-muted hover:text-ink",
    danger: "bg-danger text-white hover:bg-[#a82020]",
  }[variant];
  return `${base} ${sizes} ${variants} ${extra}`;
}

export function Button({ variant, size, className = "", ...rest }: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return <button {...rest} className={buttonClass(variant, size, className)} />;
}

export function ButtonLink({ variant, size, className = "", ...rest }: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link {...rest} className={buttonClass(variant, size, className)} />;
}

export const inputClass =
  "w-full rounded-lg border border-[#ced4da] bg-white px-3.5 py-2.5 text-[15px] text-ink placeholder:text-[#8a929a] focus:border-ink focus:outline-none focus:ring-2 focus:ring-brand/60 disabled:bg-surface";

export function Field({ label, error, hint, htmlFor, children, aside }: { label: string; error?: string; hint?: string; htmlFor: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={htmlFor} className="font-ui text-sm font-bold">
          {label}
        </label>
        {aside}
      </div>
      {children}
      {hint && !error && <p className="text-xs text-muted">{hint}</p>}
      {error && (
        <p className="text-xs font-semibold text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function Tag({ children, tone = "soft" }: { children: ReactNode; tone?: "soft" | "solid" }) {
  return (
    <span
      className={`inline-block rounded-md px-2.5 py-1 font-ui text-[11px] font-bold uppercase tracking-wide ${
        tone === "solid" ? "bg-brand text-ink" : "bg-brand-soft text-brand-ink"
      }`}
    >
      {children}
    </span>
  );
}

export function Avatar({ src, name, size = 36 }: { src?: string | null; name: string; size?: number }) {
  const style = { width: size, height: size, fontSize: Math.max(11, size * 0.38) };
  // eslint-disable-next-line @next/next/no-img-element
  if (src) return <img src={src} alt="" width={size} height={size} style={style} className="shrink-0 rounded-full border border-line object-cover" referrerPolicy="no-referrer" />;
  return (
    <span style={style} aria-hidden className="inline-flex shrink-0 items-center justify-center rounded-full bg-brand font-ui font-extrabold text-ink">
      {initials(name) || "?"}
    </span>
  );
}

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-5 flex items-end justify-between border-b border-line pb-3">
      <h2 className="flex items-center gap-2.5 text-2xl">
        <span aria-hidden className="size-2 rounded-full bg-brand" />
        {children}
      </h2>
      {aside}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-[var(--radius-card)] border border-dashed border-line bg-surface px-6 py-12 text-center">
      <p className="font-extrabold">{title}</p>
      {children && <p className="mx-auto mt-1 max-w-sm text-sm text-muted">{children}</p>}
    </div>
  );
}

export function Spinner() {
  return <span aria-hidden className="inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent" />;
}
