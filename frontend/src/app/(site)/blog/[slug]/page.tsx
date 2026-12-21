import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { apiGet, getMe } from "@/lib/api";
import type { Comment, Paginated, PostDetail, SiteInfo } from "@/lib/types";
import { formatDate, timeAgo } from "@/lib/format";
import { SiteHeader } from "@/components/SiteHeader";
import { CategoryNav } from "@/components/CategoryNav";
import { Markdown } from "@/components/Markdown";
import { CommentForm } from "@/components/CommentForm";
import { CategoriesCard, FollowUsCard } from "@/components/Widgets";
import { Avatar, Tag } from "@/components/ui";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await apiGet<PostDetail>(`/posts/${(await params).slug}/`);
  return {
    title: post.title,
    description: post.short_description,
    openGraph: { title: post.title, description: post.short_description, images: [post.featured_image], type: "article" },
  };
}

export default async function ArticlePage({ params }: Props) {
  const { slug } = await params;
  const [post, site, comments, me] = await Promise.all([
    apiGet<PostDetail>(`/posts/${slug}/`),
    apiGet<SiteInfo>("/site/"),
    apiGet<Paginated<Comment>>(`/posts/${slug}/comments/`, { fresh: true, searchParams: { page_size: 50 } }),
    getMe(),
  ]);

  return (
    <>
      <SiteHeader />
      <CategoryNav active={post.category.id} />
      <main className="mx-auto grid max-w-[1180px] gap-10 px-4 pt-6 md:px-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <article>
          <Link href="/posts" className="inline-flex items-center gap-1.5 font-ui text-xs font-bold text-muted hover:text-ink">
            <ArrowLeft size={14} /> Back to all articles
          </Link>

          <p className="mt-5 flex flex-wrap items-center gap-2.5 font-ui text-xs font-semibold uppercase tracking-wide text-muted">
            <Tag tone="solid">{post.category.name}</Tag>
            <span>
              {formatDate(post.created_at)} · {post.read_time} min read
            </span>
          </p>
          <h1 className="mt-4 text-[2rem] leading-[1.12] sm:text-5xl">{post.title}</h1>

          <div className="mt-6 flex items-center gap-3 border-b border-line pb-5">
            <Avatar src={post.author.avatar} name={post.author.name} size={44} />
            <div className="leading-tight">
              <p className="font-ui text-sm font-extrabold">{post.author.name}</p>
              <p className="mt-0.5 text-xs text-muted">
                {[post.author.headline, `@${post.author.username}`].filter(Boolean).join(" · ")}
              </p>
            </div>
          </div>

          <figure className="mt-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={post.featured_image} alt="" className="aspect-[16/9] w-full rounded-2xl border border-line object-cover" />
            {post.featured_image_caption && <figcaption className="mt-2 text-xs text-muted">{post.featured_image_caption}</figcaption>}
          </figure>

          <p className="mt-7 max-w-[62ch] text-[1.125rem] leading-relaxed text-ink">{post.short_description}</p>
          <div className="mt-5">
            <Markdown>{post.blog_body}</Markdown>
          </div>

          <section aria-labelledby="comments-heading" className="mt-12 border-t border-line pt-8">
            <h2 id="comments-heading" className="flex items-center gap-2.5 text-2xl">
              Comments
              <span className="inline-flex size-6 items-center justify-center rounded-full bg-brand font-ui text-xs font-extrabold">{comments.count}</span>
            </h2>
            <ul className="mt-5 space-y-3">
              {comments.results.map((c) => (
                <li key={c.id} className="rounded-[var(--radius-card)] border border-line bg-surface px-5 py-4">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="font-ui text-sm font-extrabold">{c.user.name}</p>
                    <time dateTime={c.created_at} className="text-xs text-muted">
                      {timeAgo(c.created_at)}
                    </time>
                  </div>
                  <p className="mt-1 whitespace-pre-line break-words text-sm leading-relaxed text-[#495057]">{c.comment}</p>
                </li>
              ))}
              {comments.count === 0 && <li className="text-sm text-muted">No comments yet. Start the conversation.</li>}
            </ul>
            <div className="mt-5">
              <CommentForm slug={slug} signedInAs={me?.full_name ?? null} />
            </div>
          </section>
        </article>

        <aside className="space-y-5 lg:sticky lg:top-6 lg:self-start">
          <CategoriesCard categories={site.categories} />
          <FollowUsCard links={site.social_links} />
        </aside>
      </main>
    </>
  );
}
