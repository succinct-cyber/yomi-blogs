"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Upload } from "lucide-react";
import { clientApi, ClientApiError } from "@/lib/client";
import type { PostDetail, PostStatus } from "@/lib/types";
import { Button, Field, inputClass } from "../ui";
import { Markdown } from "../Markdown";
import { PageHeader, StatusPill } from "./PageHeader";
import { useToast } from "../Toast";

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ["image/png", "image/jpeg", "image/webp"];

export function PostForm({ categories, post }: { categories: { id: number; name: string }[]; post?: PostDetail }) {
  const router = useRouter();
  const toast = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const [f, setF] = useState({
    title: post?.title ?? "",
    category: String(post?.category.id ?? ""),
    status: (post?.status ?? "Draft") as PostStatus,
    short_description: post?.short_description ?? "",
    blog_body: post?.blog_body ?? "",
    caption: post?.featured_image_caption ?? "",
    is_featured: post?.is_featured ?? false,
  });
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(post?.featured_image ?? null);
  const [tab, setTab] = useState<"write" | "preview">("write");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<"draft" | "publish" | "save" | null>(null);

  useEffect(() => () => { if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview); }, [preview]);

  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));

  function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    if (!picked) return;
    if (!TYPES.includes(picked.type)) return setErrors((x) => ({ ...x, featured_image: "Use a PNG, JPG or WebP image." }));
    if (picked.size > MAX_BYTES) return setErrors((x) => ({ ...x, featured_image: "Image must be 5MB or smaller." }));
    setErrors(({ featured_image, ...rest }) => rest);
    setFile(picked);
    setPreview(URL.createObjectURL(picked));
  }

  async function submit(kind: "draft" | "publish" | "save") {
    const status: PostStatus = kind === "draft" ? "Draft" : kind === "publish" ? "Published" : f.status;
    const missing: Record<string, string> = {};
    if (!f.title.trim()) missing.title = "Add a title.";
    if (!f.category) missing.category = "Choose a category.";
    if (!post && !file) missing.featured_image = "Upload a featured image.";
    if (!f.short_description.trim()) missing.short_description = "Add a short description.";
    if (!f.blog_body.trim()) missing.blog_body = "Write the article body.";
    if (Object.keys(missing).length) return setErrors(missing);

    const body = new FormData();
    body.set("title", f.title.trim());
    body.set("category", f.category);
    body.set("status", status);
    body.set("short_description", f.short_description.trim());
    body.set("blog_body", f.blog_body);
    body.set("featured_image_caption", f.caption.trim());
    body.set("is_featured", String(f.is_featured));
    if (file) body.set("featured_image", file);

    setBusy(kind);
    setErrors({});
    try {
      await clientApi(post ? `dashboard/posts/${post.id}` : "dashboard/posts", { method: post ? "PATCH" : "POST", form: body });
      toast(status === "Published" ? "Published" : post ? "Saved" : "Draft saved");
      router.push("/dashboard/posts");
      router.refresh();
    } catch (err) {
      if (err instanceof ClientApiError && Object.keys(err.fields).length) setErrors(err.fields);
      else toast(err instanceof ClientApiError ? err.message : "Could not save the post.", "error");
      setBusy(null);
    }
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); submit("save"); }} noValidate>
      <PageHeader
        title={post ? "Edit Post" : "Add Post"}
        badge={<StatusPill status={f.status} />}
        subtitle="Compose a new technical article or update an existing post before publishing to the live feed."
        actions={
          <>
            <Button type="button" variant="outline" disabled={!!busy} onClick={() => submit("draft")}>
              {busy === "draft" ? "Saving…" : "Save Draft"}
            </Button>
            <Button type="button" disabled={!!busy} onClick={() => submit("publish")}>
              {busy === "publish" ? "Publishing…" : "Publish Post"}
            </Button>
          </>
        }
      />

      <div className="space-y-6 rounded-[var(--radius-card)] border border-line p-6 sm:p-7">
        <Field label="Post Title" htmlFor="title" error={errors.title}>
          <input id="title" maxLength={100} value={f.title} onChange={(e) => set("title", e.target.value)} className={inputClass} />
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Category" htmlFor="category" error={errors.category}>
            <select id="category" value={f.category} onChange={(e) => set("category", e.target.value)} className={inputClass}>
              <option value="">Select a category</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Publication Status" htmlFor="status">
            <select id="status" value={f.status} onChange={(e) => set("status", e.target.value as PostStatus)} className={inputClass}>
              <option>Draft</option>
              <option>Published</option>
            </select>
          </Field>
        </div>

        <Field label="Featured Image" htmlFor="image" error={errors.featured_image}>
          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-dashed border-[#c5ccd3] bg-surface p-4">
            <div className="flex h-[78px] w-[138px] shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-white text-xs text-muted">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {preview ? <img src={preview} alt="Featured image preview" className="size-full object-cover" /> : "No image"}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-ui text-sm font-extrabold">{file?.name ?? (post ? post.featured_image.split("/").pop() : "No file chosen")}</p>
              <p className="mt-0.5 text-sm text-muted">Recommended 16:9 ratio (PNG or JPG, max 5MB).</p>
            </div>
            <input ref={fileInput} id="image" type="file" accept={TYPES.join(",")} onChange={pick} className="sr-only" />
            <Button type="button" variant="outline" onClick={() => fileInput.current?.click()}>
              <Upload size={15} /> {preview ? "Replace" : "Upload"}
            </Button>
          </div>
        </Field>
        <Field label="Image caption (optional)" htmlFor="caption" error={errors.featured_image_caption}>
          <input id="caption" maxLength={200} value={f.caption} onChange={(e) => set("caption", e.target.value)} className={inputClass} placeholder="Shown under the image on the article page" />
        </Field>

        <Field label="Short Description" htmlFor="short_description" error={errors.short_description} hint={`${f.short_description.length}/500`}>
          <textarea id="short_description" rows={3} maxLength={500} value={f.short_description} onChange={(e) => set("short_description", e.target.value)} className={inputClass} />
        </Field>

        <Field
          label="Article Body"
          htmlFor="blog_body"
          error={errors.blog_body}
          aside={
            <div role="tablist" aria-label="Editor mode" className="flex gap-1 font-ui text-xs font-bold">
              {(["write", "preview"] as const).map((t) => (
                <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`rounded-md px-2.5 py-1 ${tab === t ? "bg-ink text-white" : "text-muted hover:text-ink"}`}>
                  {t === "write" ? "Write" : "Preview"}
                </button>
              ))}
            </div>
          }
          hint="Markdown supported: ## headings, **bold**, `code`, fenced code blocks, lists and links."
        >
          {tab === "write" ? (
            <textarea id="blog_body" rows={14} value={f.blog_body} onChange={(e) => set("blog_body", e.target.value)} className={`${inputClass} min-h-[280px] resize-y bg-surface leading-relaxed`} />
          ) : (
            <div className="min-h-[280px] rounded-lg border border-line bg-white p-5">{f.blog_body.trim() ? <Markdown>{f.blog_body}</Markdown> : <p className="text-sm text-muted">Nothing to preview yet.</p>}</div>
          )}
        </Field>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5">
          <label className="flex cursor-pointer items-center gap-2.5 font-ui text-sm font-bold">
            <input type="checkbox" checked={f.is_featured} onChange={(e) => set("is_featured", e.target.checked)} className="size-[18px] accent-ink" />
            Feature this post on the home hero &amp; featured grid
          </label>
          <div className="flex items-center gap-3">
            <Link href="/dashboard/posts" className="font-ui text-sm font-bold text-muted hover:text-ink">
              Cancel
            </Link>
            <Button disabled={!!busy}>{busy === "save" ? "Saving…" : "Save Changes"}</Button>
          </div>
        </div>
      </div>
    </form>
  );
}
