import type { Metadata } from "next";
import { apiGet, hasPerm } from "@/lib/api";
import { requirePerm } from "@/lib/guards";
import type { Category, Paginated } from "@/lib/types";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { CategoryManager } from "@/components/dashboard/CategoryManager";

export const metadata: Metadata = { title: "Categories" };

export default async function CategoriesPage() {
  const me = await requirePerm("blogs.view_category", "/dashboard/categories");
  const data = await apiGet<Paginated<Category>>("/dashboard/categories/", { auth: true, searchParams: { page_size: 50 } });
  return (
    <>
      <PageHeader title="Categories" subtitle="Group articles so readers can browse by topic." />
      <CategoryManager categories={data.results} canAdd={hasPerm(me, "blogs.add_category")} canChange={hasPerm(me, "blogs.change_category")} canDelete={hasPerm(me, "blogs.delete_category")} />
    </>
  );
}
