import type { Metadata } from "next";
import { apiGet } from "@/lib/api";
import { requirePerm } from "@/lib/guards";
import type { Category } from "@/lib/types";
import { PostForm } from "@/components/dashboard/PostForm";

export const metadata: Metadata = { title: "New post" };

export default async function NewPost() {
  await requirePerm("blogs.add_blog", "/dashboard/posts/new");
  const categories = await apiGet<Category[]>("/categories/", { fresh: true });
  return <PostForm categories={categories} />;
}
