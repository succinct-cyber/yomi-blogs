import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE, API_BASE, REFRESH_COOKIE } from "@/lib/constants";
import { clearAuthCookies, setAccessCookie } from "@/lib/cookies";

/**
 * 1. Silently renews the 15-minute access token from the refresh cookie, so server
 *    components always see a fresh token (Server Components can't set cookies).
 * 2. Sends signed-out visitors away from /dashboard.
 */
export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const access = req.cookies.get(ACCESS_COOKIE)?.value;
  const refresh = req.cookies.get(REFRESH_COOKIE)?.value;
  const needsAuth = pathname.startsWith("/dashboard");

  const toLogin = () => {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  };

  if (access) return NextResponse.next();

  if (refresh) {
    try {
      const r = await fetch(`${API_BASE}/auth/refresh/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh }),
        cache: "no-store",
      });
      if (r.ok) {
        const { access: fresh } = (await r.json()) as { access: string };
        const headers = new Headers(req.headers);
        const cookie = (headers.get("cookie") ?? "")
          .split(/;\s*/)
          .filter((c) => c && !c.startsWith(`${ACCESS_COOKIE}=`))
          .concat(`${ACCESS_COOKIE}=${fresh}`)
          .join("; ");
        headers.set("cookie", cookie);
        const res = NextResponse.next({ request: { headers } });
        setAccessCookie(res.cookies, fresh);
        return res;
      }
      if (r.status === 401) {
        const res = needsAuth ? toLogin() : NextResponse.next();
        clearAuthCookies(res.cookies);
        return res;
      }
    } catch {
      /* API unreachable: fall through and let the page render its own error state */
    }
  }

  return needsAuth && !refresh ? toLogin() : NextResponse.next();
}

export const config = {
  matcher: ["/((?!api/|_next/|favicon|icon-|apple-touch|logo-|.*\\.(?:svg|png|jpg|jpeg|ico|webp|css|js|map)$).*)"],
};
