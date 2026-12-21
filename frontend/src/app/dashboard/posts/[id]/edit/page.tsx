import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { apiGet } from "@/lib/api";
import { requirePerm } from "@/lib/guards";
import type { Category, PostDetail } from "@/lib/types";
import { PostForm } from "@/components/dashboard/PostForm";

export const metadata: Metadata = { title: "Edit post" };

export default async function EditPost({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  await requirePerm("blogs.change_blog", `/dashboard/posts/${id}/edit`);
  const [post, categories] = await Promise.all([apiGet<PostDetail>(`/dashboard/posts/${id}/`, { auth: true }), apiGet<Category[]>("/categories/", { fresh: true })]);
  return <PostForm key={post.id} categories={categories} post={post} />;
}
