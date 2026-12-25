import { NextResponse, type NextRequest } from "next/server";
import { API_BASE, REFRESH_COOKIE } from "@/lib/constants";
import { clearAuthCookies, setAuthCookies } from "@/lib/cookies";
import { isSameOrigin } from "@/lib/origin";

const ENDPOINTS: Record<string, string> = {
  login: "/auth/login/",
  register: "/auth/register/",
  google: "/auth/google/",
  verify: "/auth/verify-email/",
  resend: "/auth/resend-verification/",
};

function sameOrigin(req: NextRequest) {
  const origin = req.headers.get("origin");
  return !origin || origin === req.nextUrl.origin;
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ action: string }> }) {
  if (!isSameOrigin(req)) return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
  const { action } = await ctx.params;

  if (action === "logout") {
    const refresh = req.cookies.get(REFRESH_COOKIE)?.value;
    if (refresh) {
      await fetch(`${API_BASE}/auth/logout/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh }),
      }).catch(() => null);
    }
    const res = NextResponse.json({ ok: true });
    clearAuthCookies(res.cookies);
    return res;
  }

  const target = ENDPOINTS[action];
  if (!target) return NextResponse.json({ detail: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  let upstream: Response;
  try {
    upstream = await fetch(`${API_BASE}${target}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ detail: "The server is unreachable. Try again in a moment." }, { status: 502 });
  }

  const data = await upstream.json().catch(() => ({ detail: "Unexpected server response." }));
  if (!upstream.ok) return NextResponse.json(data, { status: upstream.status });

  // Register / resend answer with a message only (no session). Pass it through untouched.
  if (!data.access) return NextResponse.json(data, { status: upstream.status });

  // Sign-in style responses: tokens go into httpOnly cookies; the browser only ever receives the user object.
  
  const res = NextResponse.json({ user: data.user }, { status: upstream.status });
  setAuthCookies(res.cookies, { access: data.access, refresh: data.refresh });
  return res;
}
