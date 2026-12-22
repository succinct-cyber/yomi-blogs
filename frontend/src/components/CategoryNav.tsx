import Link from "next/link";
import { apiGet } from "@/lib/api";
import type { SiteInfo } from "@/lib/types";

export async function CategoryNav({ active }: { active: number | "all" | null }) {
  const { categories } = await apiGet<SiteInfo>("/site/");
  const pill = (isActive: boolean) =>
    `block whitespace-nowrap rounded-full px-3.5 py-1.5 font-ui text-[13px] font-bold transition-colors ${
      isActive ? "bg-ink text-white" : "text-[#495057] hover:bg-surface hover:text-ink"
    }`;
  return (
    <nav aria-label="Categories" className="border-b border-line bg-white">
      <ul className="mx-auto flex max-w-[1180px] gap-1 overflow-x-auto px-4 py-2.5 [scrollbar-width:none] md:px-6 [&::-webkit-scrollbar]:hidden">
        <li className="shrink-0">
          <Link href="/posts" className={pill(active === "all")} aria-current={active === "all" ? "page" : undefined}>
            All Posts
          </Link>
        </li>
        {categories.map((c) => (
          <li key={c.id} className="shrink-0">
            <Link href={`/category/${c.id}`} className={pill(active === c.id)} aria-current={active === c.id ? "page" : undefined}>
              {c.name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
