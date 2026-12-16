"use client";

import Image from "next/image";
import { AnimatePresence, motion, useInView, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

import { anatomy } from "@/data/anatomy";
import { media } from "@/data/media";
import { useMounted } from "@/lib/use-media";
import { cn } from "@/lib/utils";

/**
 * Dark "design" section: the device large, with numbered hotspots. The
 * callouts step through on their own until the visitor picks one.
 */
export function Anatomy() {
  const [active, setActive] = useState(0);
  const [auto, setAuto] = useState(true);
  const mounted = useMounted();
  const prefersReduced = useReducedMotion();
  const reduce = mounted && prefersReduced === true;
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.4 });

  useEffect(() => {
    if (!auto || reduce || !inView) return;
    const t = window.setInterval(() => setActive((a) => (a + 1) % anatomy.length), 3200);
    return () => window.clearInterval(t);
  }, [auto, reduce, inView]);

  const pick = (i: number) => {
    setAuto(false);
    setActive(i);
  };
  const point = anatomy[active];

  return (
    <section id="design" aria-labelledby="design-title" className="aura aura-teal grain mx-2 rounded-[32px] py-20 text-white sm:mx-3 md:mx-5 md:rounded-[48px] md:py-32">
      {/* a soft pool of light behind the device */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[55%] h-[70%] w-[90%] -translate-x-1/2 -translate-y-1/2 bg-[radial-gradient(closest-side,rgb(185_216_197/0.35),rgb(185_216_197/0.08)_60%,transparent)]"
      />
      <div className="container-page relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto max-w-2xl text-center"
        >
          <p className="eyebrow eyebrow-light">Design</p>
          <h2 id="design-title" className="mt-4 text-title font-semibold text-balance">
            Considered down to <span className="accent text-[1.08em] !text-mint">the last detail.</span>
          </h2>
          <p className="mt-5 text-[1.0625rem] leading-relaxed text-white/70 md:text-lg">
            A quiet object for a busy surface. Every part of PUREL is shaped to be simple to use and easy to live with.
          </p>
        </motion.div>

        <div ref={ref} className="relative mx-auto mt-10 max-w-[980px] md:mt-14">
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 30 }}
            whileInView={{ opacity: 1, scale: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
            className="relative aspect-[1600/1250]"
          >
            <Image src={media.anatomy.src} alt={media.anatomy.alt} fill sizes="(min-width: 1024px) 980px, 100vw" className="object-contain" />
            {anatomy.map((p, i) => (
              <button
                key={p.id}
                type="button"
                onClick={() => pick(i)}
                aria-label={`${i + 1}. ${p.title}`}
                aria-pressed={i === active}
                className="group absolute grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center"
                style={{ left: `${p.x}%`, top: `${p.y}%` }}
              >
                {i === active && !reduce && <span className="absolute size-9 animate-ping rounded-full bg-mint/50" />}
                <span
                  className={cn(
                    "relative grid size-7 place-items-center rounded-full text-xs font-semibold tabular-nums shadow-[0_4px_16px_rgb(11_47_49/0.45)] transition",
                    i === active ? "scale-110 bg-mint text-teal" : "bg-teal/75 text-white ring-1 ring-mint/60 backdrop-blur-sm group-hover:bg-teal",
                  )}
                >
                  {i + 1}
                </span>
              </button>
            ))}
          </motion.div>

          {/* detail card for the active point (wide screens) */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 hidden justify-center md:flex">
            <AnimatePresence mode="wait">
              <motion.div
                key={point.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.35 }}
                className="max-w-md rounded-[18px] border border-white/15 bg-teal-night/40 px-6 py-4 text-center backdrop-blur-md"
                aria-live="polite"
              >
                <p className="font-medium">{point.title}</p>
                <p className="mt-1 text-sm text-white/70">{point.body}</p>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        <ol className="mx-auto mt-8 grid max-w-[980px] gap-2 md:mt-12 md:grid-cols-4 md:gap-4">
          {anatomy.map((p, i) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => pick(i)}
                aria-pressed={i === active}
                className={cn(
                  "flex w-full gap-3 rounded-[14px] p-4 text-left transition md:block",
                  i === active ? "bg-white/[0.1] ring-1 ring-mint/30" : "hover:bg-white/[0.05]",
                )}
              >
                <span className={cn("font-mono text-xs tabular-nums", i === active ? "text-mint" : "text-white/50")}>0{i + 1}</span>
                <span className="block">
                  <span className={cn("block text-[0.9375rem] font-medium md:mt-2", i === active ? "text-white" : "text-white/70")}>{p.title}</span>
                  <span className="mt-1 block text-sm leading-relaxed text-white/65 md:hidden">{p.body}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
        <p className="mt-8 text-center text-xs text-white/55">Concept render. Final materials and details will be confirmed before launch.</p>
      </div>
    </section>
  );
}
