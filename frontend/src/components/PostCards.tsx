import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { Post } from "@/lib/types";
import { formatDate, timeAgo } from "@/lib/format";
import { Tag } from "./ui";

const href = (p: Post) => `/blog/${p.slug}`;
const card = "relative rounded-[var(--radius-card)] border border-line bg-white transition-shadow hover:shadow-md";
const stretched = "after:absolute after:inset-0 after:content-[''] focus-visible:after:rounded-[var(--radius-card)]";

export function Hero({ post }: { post: Post }) {
  return (
    <section
      className="relative isolate overflow-hidden rounded-[20px] bg-hero text-white"
      style={{
        backgroundImage: `linear-gradient(90deg, rgba(21,25,27,.94) 0%, rgba(21,25,27,.7) 55%, rgba(21,25,27,.35) 100%), url("${post.featured_image}")`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
    >
      <div className="max-w-2xl px-6 py-12 sm:px-12 sm:py-[72px]">
        <p className="flex flex-wrap items-center gap-3 font-ui text-xs font-semibold uppercase tracking-wide text-white/75">
          <Tag tone="solid">Featured</Tag>
          <span>
            {formatDate(post.created_at)} · {post.read_time} min read
          </span>
        </p>
        <h1 className="mt-5 text-3xl leading-[1.12] sm:text-[2.75rem]">{post.title}</h1>
        <p className="mt-4 line-clamp-3 max-w-xl text-[15px] leading-relaxed text-white/80">{post.short_description}</p>
        <div className="mt-7 flex flex-wrap items-center gap-5">
          <Link href={href(post)} className="inline-flex h-11 items-center gap-2 rounded-lg bg-brand px-5 font-ui text-sm font-bold text-ink hover:bg-brand-hover">
            Continue reading <ArrowRight size={16} />
          </Link>
          <span className="text-sm text-white/80">By {post.author.name}</span>
        </div>
      </div>
    </section>
  );
}

export function FeaturedCard({ post }: { post: Post }) {
  return (
    <article className={`${card} flex flex-col p-4`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={post.featured_image} alt="" loading="lazy" className="aspect-[16/7] w-full rounded-xl border border-line object-cover" />
      <div className="mt-4 flex items-center justify-between gap-3">
        <Tag>{post.category.name}</Tag>
        <span className="text-xs text-muted">
          {timeAgo(post.created_at)} · {post.read_time} min read
        </span>
      </div>
      <h3 className="mt-3 text-xl leading-snug">
        <Link href={href(post)} className={stretched}>
          {post.title}
        </Link>
      </h3>
      <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted">{post.short_description}</p>
      <div className="mt-auto flex items-center justify-between border-t border-line pt-3.5 text-xs">
        <span className="text-muted">By {post.author.name}</span>
        <span className="inline-flex items-center gap-1.5 font-ui text-sm font-bold">
          Read article <ArrowRight size={14} />
        </span>
      </div>
    </article>
  );
}

export function RecentRow({ post }: { post: Post }) {
  return (
    <article className={`${card} p-5`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Tag>{post.category.name}</Tag>
        <span className="text-xs text-muted">
          {timeAgo(post.created_at)} · {post.author.name} · {post.read_time} min read
        </span>
      </div>
      <h3 className="mt-3 text-xl leading-snug">
        <Link href={href(post)} className={stretched}>
          {post.title}
        </Link>
      </h3>
      <p className="mt-1.5 line-clamp-2 max-w-[60ch] text-sm leading-relaxed text-muted">{post.short_description}</p>
    </article>
  );
}

export function Pagination({ basePath, page, count, pageSize, params = {} }: { basePath: string; page: number; count: number; pageSize: number; params?: Record<string, string> }) {
  const pages = Math.max(1, Math.ceil(count / pageSize));
  if (pages <= 1) return null;
  const link = (p: number) => {
    const q = new URLSearchParams({ ...params, page: String(p) });
    return `${basePath}?${q}`;
  };
  const cls = "inline-flex h-9 items-center rounded-lg border border-line px-3.5 font-ui text-sm font-bold hover:bg-surface";
  return (
    <nav aria-label="Pagination" className="mt-8 flex items-center justify-between">
      {page > 1 ? <Link href={link(page - 1)} className={cls} rel="prev">Newer</Link> : <span />}
      <span className="text-sm text-muted">
        Page {page} of {pages}
      </span>
      {page < pages ? <Link href={link(page + 1)} className={cls} rel="next">Older</Link> : <span />}
    </nav>
  );
}
