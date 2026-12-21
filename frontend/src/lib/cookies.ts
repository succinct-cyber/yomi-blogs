import { ACCESS_COOKIE, REFRESH_COOKIE, REFRESH_MAX_AGE } from "./constants";

type CookieWriter = { set: (name: string, value: string, opts: Record<string, unknown>) => unknown; delete: (name: string) => unknown };

/** Read `exp` from a JWT without verifying it (Django verifies; we only need the lifetime). Edge-safe. */
export function jwtMaxAge(token: string, fallback = 900): number {
  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    const secs = payload.exp - Math.floor(Date.now() / 1000);
    return secs > 0 ? secs : fallback;
  } catch {
    return fallback;
  }
}

const base = () => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
});

export function setAccessCookie(jar: CookieWriter, access: string) {
  jar.set(ACCESS_COOKIE, access, { ...base(), maxAge: jwtMaxAge(access) });
}

export function setAuthCookies(jar: CookieWriter, tokens: { access: string; refresh?: string }) {
  setAccessCookie(jar, tokens.access);
  if (tokens.refresh) jar.set(REFRESH_COOKIE, tokens.refresh, { ...base(), maxAge: REFRESH_MAX_AGE });
}

export function clearAuthCookies(jar: CookieWriter) {
  jar.set(ACCESS_COOKIE, "", { ...base(), maxAge: 0 });
  jar.set(REFRESH_COOKIE, "", { ...base(), maxAge: 0 });
}
