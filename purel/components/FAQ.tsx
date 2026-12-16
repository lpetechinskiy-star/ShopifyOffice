"use client";

import { SiteLink as Link } from "@/components/SiteLink";
import { AnimatePresence, motion } from "framer-motion";
import { Plus } from "lucide-react";
import { useState } from "react";

import { faq } from "@/data/faq";
import { cn } from "@/lib/utils";
import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";

export function FAQ() {
  const [openId, setOpenId] = useState<string | null>(faq[0]?.id ?? null);

  return (
    <section id="faq" aria-labelledby="faq-title" className="aura aura-mint aura-fade py-24 md:py-32">
      <div className="container-page grid gap-10 lg:grid-cols-12 lg:gap-16">
        <Reveal className="lg:col-span-4">
          <SectionHeading id="faq-title" eyebrow="FAQ" title="Questions, answered." accent="answered." />
          <p className="mt-5 text-[0.9375rem] leading-relaxed text-muted">
            Some answers depend on final product details and will be updated before launch. Something missing?{" "}
            <Link href="/info/contact" className="text-teal underline decoration-teal/30 underline-offset-4 hover:decoration-teal">
              Get in touch
            </Link>
            .
          </p>
        </Reveal>
        <Reveal delay={0.06} className="lg:col-span-8">
          <ul className="space-y-3">
            {faq.map((item) => {
              const open = openId === item.id;
              return (
                <li key={item.id} className={cn("overflow-hidden rounded-[22px] transition-colors duration-300", open ? "bg-paper shadow-[var(--shadow-soft)]" : "bg-white/55 ring-1 ring-white/80 hover:bg-white/80")}>
                  <h3>
                    <button
                      type="button"
                      id={`faq-q-${item.id}`}
                      aria-expanded={open}
                      aria-controls={`faq-a-${item.id}`}
                      onClick={() => setOpenId(open ? null : item.id)}
                      className="flex w-full items-center justify-between gap-6 px-5 py-5 text-left text-[1.0625rem] font-medium tracking-[-0.01em] md:px-7 md:py-6"
                    >
                      {item.question}
                      <span className={cn("grid size-9 shrink-0 place-items-center rounded-full bg-mint/60 text-teal transition duration-300", open && "rotate-45 bg-teal text-white")}>
                        <Plus className="size-4" strokeWidth={1.8} aria-hidden="true" />
                      </span>
                    </button>
                  </h3>
                  <AnimatePresence initial={false}>
                    {open && (
                      <motion.div
                        id={`faq-a-${item.id}`}
                        role="region"
                        aria-labelledby={`faq-q-${item.id}`}
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden"
                      >
                        <p className="max-w-2xl px-5 pb-6 text-[0.9375rem] leading-relaxed text-muted md:px-7">{item.answer}</p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </li>
              );
            })}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}
