"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";

const isStatic = process.env.NEXT_PUBLIC_PUREL_STATIC === "1";

/**
 * Maps an app route to a file of the static preview (all pages flattened
 * into one folder, plain relative links): "/#faq" → "#faq" on the home page
 * or "./index.html#faq" elsewhere, "/info/returns" → "./info-returns.html".
 */
export function staticHref(href: string, onHome: boolean) {
  const [path, hash] = href.split("#");
  if (path === "/" || path === "") return onHome ? `#${hash ?? "top"}` : `./index.html${hash ? `#${hash}` : ""}`;
  const file = `./${path.replace(/^\//, "").replace(/\//g, "-")}.html`;
  return hash ? `${file}#${hash}` : file;
}

/** next/link in the app; a plain relative <a> in the static preview. */
export function SiteLink({ href, prefetch, ...rest }: ComponentProps<typeof Link> & { href: string }) {
  const pathname = usePathname() ?? "/";
  if (!isStatic) return <Link href={href} prefetch={prefetch} {...rest} />;
  const onHome = !/checkout|info/.test(pathname);
  return <a href={staticHref(href, onHome)} {...(rest as ComponentProps<"a">)} />;
}
