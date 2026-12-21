import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { apiGet } from "@/lib/api";
import type { Paginated, Post, SiteInfo } from "@/lib/types";
import { SiteHeader } from "@/components/SiteHeader";
import { CategoryNav } from "@/components/CategoryNav";
import { PostGrid, pageNumber } from "@/components/PostGridPage";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ page?: string }> };

async function findCategory(id: string) {
  if (!/^\d+$/.test(id)) notFound();
  const { categories } = await apiGet<SiteInfo>("/site/");
  const category = categories.find((c) => c.id === Number(id));
  if (!category) notFound();
  return category;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await findCategory((await params).id)).name };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const category = await findCategory((await params).id);
  const page = pageNumber((await searchParams).page);
  const data = await apiGet<Paginated<Post>>("/posts/", { searchParams: { category: category.id, page, page_size: 9 } });
  return (
    <>
      <SiteHeader />
      <CategoryNav active={category.id} />
      <main className="mx-auto max-w-[1180px] px-4 pt-8 md:px-6">
        <h1 className="text-3xl">{category.name}</h1>
        <p className="mb-6 mt-1 text-sm text-muted">
          {category.post_count} {category.post_count === 1 ? "article" : "articles"}
        </p>
        <PostGrid data={data} page={page} basePath={`/category/${category.id}`} empty={{ title: `Nothing in ${category.name} yet`, text: "New articles in this category will show up here." }} />
      </main>
    </>
  );
}
