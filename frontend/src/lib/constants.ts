export const ACCESS_COOKIE = "yb_access";
export const REFRESH_COOKIE = "yb_refresh";
export const REFRESH_MAX_AGE = 60 * 60 * 24 * 7; // matches SIMPLE_JWT REFRESH_TOKEN_LIFETIME
export const API_URL = process.env.API_URL ?? "http://localhost:8000";
export const API_BASE = `${API_URL}/api/v1`;
export const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";
export const SITE_NAME = "Yomi Blogs";
export const OWNER_NAME = "Yomi Fabiyi";
