"use client";

import { SiteLink as Link } from "@/components/SiteLink";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, X } from "lucide-react";

import { footerNav, mainNav } from "@/data/navigation";
import { site } from "@/data/site";
import { useDialog, useScrollLock } from "@/lib/dialog";
import { Logo } from "./Logo";

export function MobileMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  useScrollLock(open);
  const ref = useDialog<HTMLDivElement>(open, onClose);
  const policies = footerNav.find((g) => g.title === "Policies")?.links ?? [];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={ref}
          id="mobile-menu"
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          tabIndex={-1}
          className="aura aura-hero fixed inset-0 z-50 flex flex-col bg-canvas md:hidden"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
        >
          <div className="container-page flex h-16 shrink-0 items-center justify-between">
            <Link href="/#top" onClick={onClose} aria-label="PUREL home" className="rounded-md">
              <Logo />
            </Link>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close menu"
              data-autofocus
              className="grid size-11 place-items-center rounded-full hover:bg-white/60"
            >
              <X className="size-[22px]" strokeWidth={1.6} aria-hidden="true" />
            </button>
          </div>
          <nav aria-label="Mobile" className="container-page flex-1 overflow-y-auto pb-[max(24px,env(safe-area-inset-bottom))]">
            <ul className="mt-6 border-t border-teal/15">
              {mainNav.map((item, i) => (
                <motion.li
                  key={item.href}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.05 + i * 0.05, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                  className="border-b border-teal/15"
                >
                  <Link
                    href={item.href}
                    onClick={onClose}
                    className="group flex items-center justify-between py-5 text-[1.85rem] font-medium tracking-[-0.03em] transition-colors hover:text-teal"
                  >
                    {item.label}
                    <span className="grid size-10 place-items-center rounded-full bg-white/60 text-teal transition-transform group-hover:translate-x-1">
                      <ArrowRight className="size-5" strokeWidth={1.6} aria-hidden="true" />
                    </span>
                  </Link>
                </motion.li>
              ))}
            </ul>
            <Link href="/#product" onClick={onClose} className="btn btn-primary mt-8 w-full">
              Shop {site.name}
            </Link>
            <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
              {policies.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} onClick={onClose} className="hover:text-teal">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
