"use client";

import { SiteLink as Link } from "@/components/SiteLink";
import { Menu } from "lucide-react";
import { useEffect, useState } from "react";

import { mainNav } from "@/data/navigation";
import { cn } from "@/lib/utils";
import { CartButton } from "./CartButton";
import { Logo } from "./Logo";
import { MobileMenu } from "./MobileMenu";

export function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      <header
        data-scrolled={scrolled}
        className={cn(
          "sticky top-0 z-40 transition-[background-color,box-shadow,backdrop-filter] duration-300 ease-out",
          scrolled ? "bg-white/85 shadow-[0_1px_0_var(--color-line)] backdrop-blur-md backdrop-saturate-150" : "bg-canvas",
        )}
      >
        <div className="container-page grid h-16 grid-cols-[1fr_auto] items-center md:h-[72px] md:grid-cols-[1fr_auto_1fr]">
          <Link href="/#top" aria-label="PUREL home" className="justify-self-start rounded-md">
            <Logo />
          </Link>
          <nav aria-label="Main" className="hidden md:block">
            <ul className="flex items-center gap-1">
              {mainNav.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="rounded-full px-4 py-2 text-[0.9375rem] text-ink-soft transition-colors hover:bg-mist hover:text-ink"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="flex items-center gap-1 justify-self-end">
            <CartButton />
            <button
              type="button"
              className="grid size-11 place-items-center rounded-full text-ink transition-colors hover:bg-mist md:hidden"
              aria-label="Open menu"
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              onClick={() => setMenuOpen(true)}
            >
              <Menu className="size-[22px]" strokeWidth={1.6} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>
      <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  );
}
