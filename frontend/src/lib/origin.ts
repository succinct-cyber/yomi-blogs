import type { NextRequest } from "next/server";

/**
 * CSRF guard for state-changing requests: the browser's Origin must be the host this site is served from.
 * Compare *hosts*, not full origins: behind a TLS-terminating proxy (Render) Next.js rebuilds the request
 * URL as plain http://, so `req.nextUrl.origin` never equals the browser's https:// Origin.
 */
export function isSameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // not a cross-site browser request (curl, same-site navigation, server-side)
  const host = req.headers.get("host") ?? req.headers.get("x-forwarded-host");
  try {
    return !!host && new URL(origin).host === host;
  } catch {
    return false; // Origin: null (sandboxed iframes, file://) or garbage
  }
}