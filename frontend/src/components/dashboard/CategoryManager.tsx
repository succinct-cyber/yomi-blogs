"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { clientApi, ClientApiError } from "@/lib/client";
import type { Category } from "@/lib/types";
import { Button, EmptyState, Field, inputClass } from "../ui";
import { Modal } from "../Modal";
import { DeleteButton } from "../ConfirmButton";
import { useToast } from "../Toast";

export function CategoryManager({ categories, canAdd, canChange, canDelete }: { categories: Category[]; canAdd: boolean; canChange: boolean; canDelete: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState<Category | "new" | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const open = (c: Category | "new") => {
    setEditing(c);
    setName(c === "new" ? "" : c.name);
    setError("");
  };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (editing === "new") await clientApi("dashboard/categories", { method: "POST", json: { name } });
      else if (editing) await clientApi(`dashboard/categories/${editing.id}`, { method: "PATCH", json: { name } });
      toast(editing === "new" ? "Category added" : "Category saved");
      setEditing(null);
      router.refresh();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.fields.name ?? err.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="mb-5 flex justify-end">
        {canAdd && (
          <Button onClick={() => open("new")}>
            <Plus size={16} /> Add Category
          </Button>
        )}
      </div>

      {categories.length === 0 ? (
        <EmptyState title="No categories yet">Posts need a category. Add one to start publishing.</EmptyState>
      ) : (
        <div className="overflow-hidden rounded-[var(--radius-card)] border border-line">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-surface font-ui text-[11px] uppercase tracking-wide text-muted">
              <tr>
                <th className="w-12 px-5 py-3 font-semibold">#</th>
                <th className="px-3 py-3 font-semibold">Name</th>
                <th className="px-3 py-3 font-semibold">Posts</th>
                <th className="px-5 py-3 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {categories.map((c, i) => (
                <tr key={c.id}>
                  <td className="px-5 py-3.5 text-xs text-muted">{i + 1}</td>
                  <td className="px-3 py-3.5 font-ui font-extrabold">{c.name}</td>
                  <td className="px-3 py-3.5 text-[#495057]">{c.post_count}</td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center justify-end gap-1">
                      {canChange && (
                        <button onClick={() => open(c)} aria-label={`Edit ${c.name}`} className="rounded-md p-1.5 hover:bg-surface">
                          <Pencil size={16} />
                        </button>
                      )}
                      {canDelete && (
                        <DeleteButton
                          path={`dashboard/categories/${c.id}`}
                          label={c.name}
                          warning={c.post_count > 0 ? `Deleting this category also permanently deletes its ${c.post_count} ${c.post_count === 1 ? "post" : "posts"} (drafts included) and their comments.` : "This category has no posts."}
                        />
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "Add category" : "Edit category"}>
        <form onSubmit={save} className="space-y-4">
          <Field label="Category name" htmlFor="category-name" error={error}>
            <input id="category-name" autoFocus required maxLength={50} value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button disabled={busy || !name.trim()}>{busy ? "Saving…" : "Save category"}</Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
