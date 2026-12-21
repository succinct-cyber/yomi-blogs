import Link from "next/link";
import { SITE_NAME } from "@/lib/constants";

export function LogoMark({ size = 34 }: { size?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/logo-mark.svg" alt="" height={size} style={{ height: size, width: "auto" }} />;
}

export function Logo({ href = "/", size = 34 }: { href?: string; size?: number }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5" aria-label={`${SITE_NAME} home`}>
      <LogoMark size={size} />
      <span className="text-[1.3rem] font-extrabold tracking-tight">{SITE_NAME}</span>
    </Link>
  );
}

/** Full wordmark from the supplied logo file (auth screens). */
export function LogoFull({ width = 150 }: { width?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/logo-full.svg" alt={SITE_NAME} width={width} style={{ width, height: "auto" }} />;
}
