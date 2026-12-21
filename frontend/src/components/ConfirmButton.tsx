"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { clientApi, ClientApiError } from "@/lib/client";
import { Button } from "./ui";
import { Modal } from "./Modal";
import { useToast } from "./Toast";

/** Trash icon → confirmation dialog → DELETE via the proxy → refresh. */
export function DeleteButton({ path, label, warning, onDone }: { path: string; label: string; warning?: string; onDone?: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} aria-label={`Delete ${label}`} className="rounded-md p-1.5 text-danger hover:bg-danger-soft">
        <Trash2 size={16} />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={`Delete “${label}”?`}>
        <p className="text-sm leading-relaxed text-muted">{warning ?? "This can’t be undone."}</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await clientApi(path, { method: "DELETE" });
                toast("Deleted");
                setOpen(false);
                onDone?.();
                router.refresh();
              } catch (e) {
                toast(e instanceof ClientApiError ? e.message : "Could not delete.", "error");
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Deleting…" : "Delete"}
          </Button>
        </div>
      </Modal>
    </>
  );
}
