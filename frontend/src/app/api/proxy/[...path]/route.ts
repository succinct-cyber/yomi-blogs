import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE, API_BASE, REFRESH_COOKIE } from "@/lib/constants";
import { clearAuthCookies, setAccessCookie } from "@/lib/cookies";
import { isSameOrigin } from "@/lib/origin";


type Ctx = { params: Promise<{ path: string[] }> };

async function call(url: URL, method: string, headers: Headers, body: ArrayBuffer | undefined, access?: string) {
  const h = new Headers(headers);
  if (access) h.set("Authorization", `Bearer ${access}`);
  return fetch(url, { method, headers: h, body, cache: "no-store" });
}

async function handler(req: NextRequest, ctx: Ctx) {
  const { path } = await ctx.params;
  if (path.some((s) => s === ".." || s === "." || s.includes("\\") || s === "")) {
    return NextResponse.json({ detail: "Bad request" }, { status: 400 });
  }
  const mutating = !["GET", "HEAD"].includes(req.method);
  const origin = req.headers.get("origin");
  if (mutating && !isSameOrigin(req)) {
    return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
  }

  const url = new URL(`${API_BASE}/${path.map(encodeURIComponent).join("/")}/`);
  req.nextUrl.searchParams.forEach((v, k) => url.searchParams.append(k, v));

  const fwd = new Headers();
  const ct = req.headers.get("content-type");
  if (ct) fwd.set("content-type", ct);
  fwd.set("accept", "application/json");
  const body = mutating ? await req.arrayBuffer() : undefined;

  let access = req.cookies.get(ACCESS_COOKIE)?.value;
  const refresh = req.cookies.get(REFRESH_COOKIE)?.value;
  let renewed: string | null = null;
  let expired = false;

  const attempt = () => call(url, req.method, fwd, body, access).catch(() => null);
  let upstream = await attempt();
  if (!upstream) return NextResponse.json({ detail: "The server is unreachable. Try again in a moment." }, { status: 502 });

  // Access token expired between middleware runs (client-side navigation): renew once and retry.
  if (upstream.status === 401 && refresh) {
    const r = await fetch(`${API_BASE}/auth/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh }),
      cache: "no-store",
    }).catch(() => null);
    if (r?.ok) {
      renewed = ((await r.json()) as { access: string }).access;
      access = renewed;
      upstream = (await attempt()) ?? upstream;
    } else if (r?.status === 401) {
      expired = true;
    }
  }

  const res =
    upstream.status === 204 || upstream.status === 205
      ? new NextResponse(null, { status: upstream.status })
      : new NextResponse(upstream.body, {
          status: upstream.status,
          headers: { "content-type": upstream.headers.get("content-type") ?? "application/json" },
        });
  if (renewed) setAccessCookie(res.cookies, renewed);
  if (expired) clearAuthCookies(res.cookies);
  return res;
}

export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE };
