import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ACCESS_COOKIE, API_BASE } from "./constants";
import type { Me } from "./types";

export class ApiError extends Error {
  constructor(public status: number, public body: unknown) {
    super(`API ${status}`);
  }
}

interface Opts {
  auth?: boolean;
  revalidate?: number | false;
  /** Public data that must never be served from cache (e.g. comments right after posting). */
  fresh?: boolean;
  searchParams?: Record<string, string | number | undefined | null>;
}

/** Server-side GET against the Django API. Public data is cached briefly; authenticated data never. */
export async function apiGet<T>(path: string, opts: Opts = {}): Promise<T> {
  const url = new URL(`${API_BASE}${path}`);
  for (const [k, v] of Object.entries(opts.searchParams ?? {})) {
    if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
  }
  const headers: Record<string, string> = { Accept: "application/json" };
  if (opts.auth) {
    const token = (await cookies()).get(ACCESS_COOKIE)?.value;
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(url, {
    headers,
    ...(opts.auth || opts.fresh ? { cache: "no-store" as const } : { next: { revalidate: opts.revalidate ?? 30 } }),
  });
  if (res.status === 404) notFound();
  if (!res.ok) throw new ApiError(res.status, await res.json().catch(() => null));
  return res.json() as Promise<T>;
}

/** The signed-in user, or null. */
export const getMe = cache(async (): Promise<Me | null> => {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!token) return null;
  try {
    const res = await fetch(`${API_BASE}/me/`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
    return res.ok ? ((await res.json()) as Me) : null;
  } catch {
    return null;
  }
});

export const hasPerm = (me: Me | null, perm: string) => !!me && (me.is_superuser || me.permissions.includes(perm));
