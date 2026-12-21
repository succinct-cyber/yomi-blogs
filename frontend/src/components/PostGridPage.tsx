import type { Paginated, Post } from "@/lib/types";
import { EmptyState } from "./ui";
import { FeaturedCard, Pagination } from "./PostCards";

export function PostGrid({ data, page, basePath, params, empty }: { data: Paginated<Post>; page: number; basePath: string; params?: Record<string, string>; empty: { title: string; text: string } }) {
  if (data.results.length === 0) return <EmptyState title={empty.title}>{empty.text}</EmptyState>;
  return (
    <>
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {data.results.map((p) => (
          <FeaturedCard key={p.id} post={p} />
        ))}
      </div>
      <Pagination basePath={basePath} page={page} count={data.count} pageSize={9} params={params} />
    </>
  );
}

export const pageNumber = (v: string | undefined) => Math.max(1, parseInt(v ?? "1", 10) || 1);
