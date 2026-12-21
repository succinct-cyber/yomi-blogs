import type { Metadata } from "next";
import { apiGet } from "@/lib/api";
import type { Paginated, Post } from "@/lib/types";
import { SiteHeader } from "@/components/SiteHeader";
import { CategoryNav } from "@/components/CategoryNav";
import { PostGrid, pageNumber } from "@/components/PostGridPage";

export const metadata: Metadata = { title: "All posts" };

export default async function AllPosts({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = pageNumber((await searchParams).page);
  const data = await apiGet<Paginated<Post>>("/posts/", { searchParams: { page, page_size: 9 } });
  return (
    <>
      <SiteHeader />
      <CategoryNav active="all" />
      <main className="mx-auto max-w-[1180px] px-4 pt-8 md:px-6">
        <h1 className="mb-6 text-3xl">All posts</h1>
        <PostGrid data={data} page={page} basePath="/posts" empty={{ title: "No articles yet", text: "Check back soon." }} />
      </main>
    </>
  );
}
