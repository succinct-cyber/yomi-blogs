/** Browser → Next.js proxy → Django. Cookies are httpOnly, so tokens never touch JS. */

export class ClientApiError extends Error {
  constructor(public status: number, public data: Record<string, unknown> | null) {
    super(extractMessage(data) ?? `Request failed (${status})`);
  }
  /** Field → first message map for inline form errors. */
  get fields(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(this.data ?? {})) {
      if (k === "detail") continue;
      out[k] = Array.isArray(v) ? String(v[0]) : typeof v === "string" ? v : "Invalid value";
    }
    return out;
  }
}

function extractMessage(data: Record<string, unknown> | null): string | null {
  if (!data) return null;
  if (typeof data.detail === "string") return data.detail;
  const first = Object.values(data)[0];
  if (Array.isArray(first) && typeof first[0] === "string") return first[0];
  if (typeof first === "string") return first;
  return null;
}

export async function clientApi<T = unknown>(path: string, init: { method?: string; json?: unknown; form?: FormData } = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  let body: BodyInit | undefined;
  if (init.form) body = init.form;
  else if (init.json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(init.json);
  }
  const res = await fetch(`/api/proxy/${path.replace(/^\//, "")}`, { method: init.method ?? "GET", headers, body });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ClientApiError(res.status, data);
  return data as T;
}

export async function authApi<T = unknown>(action: "login" | "register" | "google" | "logout" | "verify" | "resend", json?: unknown): Promise<T> {
  const res = await fetch(`/api/auth/${action}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(json ?? {}),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ClientApiError(res.status, data);
  return data as T;
}
