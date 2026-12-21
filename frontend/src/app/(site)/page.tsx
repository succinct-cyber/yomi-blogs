import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { apiGet } from "@/lib/api";
import type { HomeData } from "@/lib/types";
import { SiteHeader } from "@/components/SiteHeader";
import { CategoryNav } from "@/components/CategoryNav";
import { FeaturedCard, Hero, RecentRow } from "@/components/PostCards";
import { AboutCard, FollowUsCard } from "@/components/Widgets";
import { EmptyState, SectionTitle } from "@/components/ui";

export default async function HomePage() {
  const home = await apiGet<HomeData>("/home/", { searchParams: { recent: 4 } });
  const [hero, ...restFeatured] = home.featured_posts;
  const grid = restFeatured.slice(0, 2);
  const nothing = !hero && home.recent_posts.length === 0;

  return (
    <>
      <SiteHeader />
      <CategoryNav active="all" />
      <main className="mx-auto max-w-[1180px] space-y-12 px-4 pt-7 md:px-6">
        {nothing && (
          <EmptyState title="No articles yet">Published posts will appear here. Add the first one from the dashboard.</EmptyState>
        )}
        {hero && <Hero post={hero} />}

        {grid.length > 0 && (
          <section>
            <SectionTitle
              aside={
                <Link href="/posts" className="inline-flex items-center gap-1 font-ui text-sm font-bold text-muted hover:text-ink">
                  View all <ChevronRight size={15} />
                </Link>
              }
            >
              Featured Posts
            </SectionTitle>
            <div className="grid gap-5 md:grid-cols-2">
              {grid.map((p) => (
                <FeaturedCard key={p.id} post={p} />
              ))}
            </div>
          </section>
        )}

        {(home.recent_posts.length > 0 || home.about || home.social_links.length > 0) && (
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
            <section>
              <SectionTitle aside={<span className="font-ui text-xs font-semibold uppercase tracking-wide text-muted">{home.recent_posts.length} latest posts</span>}>
                Recent Articles
              </SectionTitle>
              <div className="space-y-4">
                {home.recent_posts.map((p) => (
                  <RecentRow key={p.id} post={p} />
                ))}
              </div>
            </section>
            <aside className="space-y-5 lg:pt-[3.6rem]">
              <AboutCard about={home.about} />
              <FollowUsCard links={home.social_links} />
            </aside>
          </div>
        )}
      </main>
    </>
  );
}
