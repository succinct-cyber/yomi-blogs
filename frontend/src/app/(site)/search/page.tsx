import type { Metadata } from "next";
import { apiGet } from "@/lib/api";
import type { Paginated, Post } from "@/lib/types";
import { SiteHeader } from "@/components/SiteHeader";
import { CategoryNav } from "@/components/CategoryNav";
import { Pagination, RecentRow } from "@/components/PostCards";
import { EmptyState } from "@/components/ui";
import { pageNumber } from "@/components/PostGridPage";

export const metadata: Metadata = { title: "Search" };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ keyword?: string; page?: string }> }) {
  const sp = await searchParams;
  const keyword = (sp.keyword ?? "").trim();
  const page = pageNumber(sp.page);
  const data = keyword ? await apiGet<Paginated<Post>>("/search/", { searchParams: { keyword, page, page_size: 10 } }) : null;
  return (
    <>
      <SiteHeader keyword={keyword} />
      <CategoryNav active={null} />
      <main className="mx-auto max-w-[820px] px-4 pt-8 md:px-6">
        {!data ? (
          <EmptyState title="Search the archive">Type a topic, title or phrase in the search box above.</EmptyState>
        ) : (
          <>
            <h1 className="text-3xl">Results for “{keyword}”</h1>
            <p className="mb-6 mt-1 text-sm text-muted">
              {data.count} {data.count === 1 ? "article" : "articles"} found
            </p>
            {data.results.length === 0 ? (
              <EmptyState title="No matches">Try a shorter keyword or browse a category.</EmptyState>
            ) : (
              <div className="space-y-4">
                {data.results.map((p) => (
                  <RecentRow key={p.id} post={p} />
                ))}
              </div>
            )}
            <Pagination basePath="/search" page={page} count={data.count} pageSize={10} params={{ keyword }} />
          </>
        )}
      </main>
    </>
  );
}
