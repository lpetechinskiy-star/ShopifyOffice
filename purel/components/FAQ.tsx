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
    <section id="faq" aria-labelledby="faq-title" className="bg-mist py-20 md:py-28">
      <div className="container-page grid gap-10 lg:grid-cols-12 lg:gap-16">
        <Reveal className="lg:col-span-4">
          <SectionHeading id="faq-title" eyebrow="FAQ" title="Questions, answered." />
          <p className="mt-5 text-[0.9375rem] leading-relaxed text-muted">
            Some answers depend on final product details and will be updated before launch. Something missing?{" "}
            <Link href="/info/contact" className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
              Get in touch
            </Link>
            .
          </p>
        </Reveal>
        <Reveal delay={0.06} className="lg:col-span-8">
          <ul className="divide-y divide-line overflow-hidden rounded-[20px] bg-paper shadow-[var(--shadow-soft)]">
            {faq.map((item) => {
              const open = openId === item.id;
              return (
                <li key={item.id}>
                  <h3>
                    <button
                      type="button"
                      id={`faq-q-${item.id}`}
                      aria-expanded={open}
                      aria-controls={`faq-a-${item.id}`}
                      onClick={() => setOpenId(open ? null : item.id)}
                      className="flex w-full items-center justify-between gap-6 px-5 py-5 text-left text-[1.0625rem] font-medium tracking-[-0.01em] transition-colors hover:bg-canvas md:px-7 md:py-6"
                    >
                      {item.question}
                      <span className={cn("grid size-8 shrink-0 place-items-center rounded-full border border-line transition-transform duration-300", open && "rotate-45 border-ink")}>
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
