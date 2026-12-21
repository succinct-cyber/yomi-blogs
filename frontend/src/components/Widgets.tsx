import Link from "next/link";
import { ArrowUpRight, FolderOpen, Info, Share2 } from "lucide-react";
import type { About, Category, SocialLink } from "@/lib/types";

const panel = "rounded-[var(--radius-card)] border border-line p-5";

function Heading({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <h2 className="flex items-center gap-2 text-lg">
      <span className="text-brand-ink" aria-hidden>
        {icon}
      </span>
      {children}
    </h2>
  );
}

export function AboutCard({ about }: { about: About | null }) {
  if (!about) return null;
  return (
    <section className={`${panel} bg-surface`}>
      <Heading icon={<Info size={16} />}>{about.about_heading}</Heading>
      <p className="mt-2.5 text-sm leading-relaxed text-muted">{about.about_description}</p>
    </section>
  );
}

export function FollowUsCard({ links }: { links: SocialLink[] }) {
  if (!links.length) return null;
  return (
    <section className={`${panel} bg-white`}>
      <Heading icon={<Share2 size={16} />}>Follow Us</Heading>
      <ul className="mt-3 border-t border-line">
        {links.map((l) => (
          <li key={l.id}>
            <a href={l.link} target="_blank" rel="noopener noreferrer" className="group flex items-center justify-between py-2.5 font-ui text-sm font-bold hover:text-brand-ink">
              {l.platform}
              <ArrowUpRight size={15} className="text-muted group-hover:text-brand-ink" aria-hidden />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function CategoriesCard({ categories }: { categories: Category[] }) {
  if (!categories.length) return null;
  return (
    <section className={`${panel} bg-surface`}>
      <Heading icon={<FolderOpen size={16} />}>Categories</Heading>
      <ul className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-3">
        {categories.map((c) => (
          <li key={c.id}>
            <Link href={`/category/${c.id}`} className="flex items-center justify-between rounded-lg border border-line bg-white px-3 py-1.5 font-ui text-[13px] font-bold hover:border-ink">
              <span className="truncate">{c.name}</span>
              <span className="ml-2 text-xs font-semibold text-muted">{c.post_count}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
