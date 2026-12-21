import type { Metadata, Viewport } from "next";
import "@fontsource-variable/mulish";
import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";
import { SITE_NAME } from "@/lib/constants";
import { ToastProvider } from "@/components/Toast";

export const metadata: Metadata = {
  title: { default: `${SITE_NAME} — Modern tech editorial`, template: `%s · ${SITE_NAME}` },
  description: "An engineering publication covering Python backend architecture, clean database design and modern web interfaces.",
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: "/apple-touch-icon.png",
  },
  manifest: "/manifest.webmanifest",
};

// Every page reads the visitor's session cookie, so render per request. Public API data is still cached for 30s.
export const dynamic = "force-dynamic";

export const viewport: Viewport = { themeColor: "#ffc107" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
