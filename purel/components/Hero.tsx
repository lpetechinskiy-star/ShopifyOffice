"use client";

import Image, { getImageProps } from "next/image";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { Fragment, useRef } from "react";

import { media } from "@/data/media";
import { product } from "@/data/product";
import { useSelection } from "@/lib/selection";
import { formatPrice } from "@/lib/utils";
import { SiteLink as Link } from "./SiteLink";

const ease = [0.22, 1, 0.36, 1] as const;
const lead = ["Meet", "a", "Better", "Way", "to"];
const accent = ["Clean", "Your", "Windows."];

function Word({ text, index }: { text: string; index: number }) {
  return (
    <span className="inline-block overflow-hidden pb-[0.1em] align-top">
      <motion.span
        className="inline-block"
        initial={{ y: "110%" }}
        animate={{ y: 0 }}
        transition={{ duration: 0.95, delay: 0.1 + index * 0.06, ease }}
      >
        {text}
      </motion.span>
    </span>
  );
}

/**
 * Campaign-style hero: copy on the left, the window scene in a tall rounded
 * pane on the right, wrapped in a mint-and-teal glow. Phones get the
 * portrait render below the copy. The section slides under the transparent
 * header so the gradient starts at the very top of the page.
 */
export function Hero() {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const scale = useTransform(scrollYProgress, [0, 1], [1, reduce ? 1 : 1.07]);
  const { variant } = useSelection();

  const common = { alt: media.hero.alt, quality: 80 };
  const { props: desktop } = getImageProps({ ...common, src: media.hero.desktop, sizes: "(min-width: 1240px) 600px, 50vw" });
  const {
    props: { srcSet: portraitSrcSet, ...img },
  } = getImageProps({ ...common, src: media.hero.mobile, sizes: "100vw", loading: "eager", fetchPriority: "high" });
  // unoptimised builds (the static preview) return a plain src instead of a srcSet
  const desktopSet = desktop.srcSet ?? desktop.src;
  const portraitSet = portraitSrcSet ?? img.src;

  return (
    <section
      ref={ref}
      id="hero"
      aria-labelledby="hero-title"
      className="aura aura-hero aura-fade-b aura-drift grain -mt-16 pt-16 md:-mt-[72px] md:pt-[72px]"
    >
      <div className="container-page relative z-10 grid items-center gap-10 pb-20 pt-8 md:pb-28 md:pt-12 lg:min-h-[min(calc(100svh-36px),900px)] lg:grid-cols-12 lg:gap-8 lg:pb-28 lg:pt-12">
        {/* copy */}
        <div className="lg:col-span-6 lg:pr-6">
          <motion.p
            className="glass inline-flex items-center gap-2 rounded-full py-1.5 pl-1.5 pr-4 text-[0.8125rem] font-medium text-teal"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease }}
          >
            <span className="rounded-full bg-teal px-2.5 py-0.5 text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-white">New</span>
            {product.category}
          </motion.p>
          <h1 id="hero-title" className="mt-6 text-display font-semibold text-balance md:mt-8">
            {lead.map((t, i) => (
              <Fragment key={t}>
                <Word text={t} index={i} />{" "}
              </Fragment>
            ))}
            <span className="accent text-[1.1em]">
              {accent.map((t, j) => (
                <Fragment key={t}>
                  <Word text={t} index={lead.length + j} />
                  {j < accent.length - 1 && " "}
                </Fragment>
              ))}
            </span>
          </h1>
          <motion.p
            className="mt-6 max-w-md text-[1.0625rem] leading-relaxed text-ink-soft md:text-lg"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.6, ease }}
          >
            Smart technology designed to make everyday window care simpler — so the light comes in and the chore stays out.
          </motion.p>
          <motion.div
            className="mt-9 flex flex-col gap-3 sm:flex-row"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.7, ease }}
          >
            <Link href="/#product" className="btn btn-primary group sm:px-7">
              Explore PUREL
              <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" strokeWidth={2} aria-hidden="true" />
            </Link>
            <Link href="/#how-it-works" className="btn btn-secondary sm:px-7">
              See How It Works
            </Link>
          </motion.div>
          <motion.p
            className="mt-8 flex items-center gap-3 text-sm text-muted"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.9 }}
          >
            <span className="flex -space-x-1.5" aria-hidden="true">
              {product.variants.map((v) => (
                <span key={v.id} className="size-5 rounded-full border-2 border-canvas shadow-sm" style={{ background: v.swatch }} />
              ))}
            </span>
            Available in {product.variants.map((v) => v.name).join(" and ")}
          </motion.p>
        </div>

        {/* visual */}
        <div className="relative lg:col-span-6">
          {/* focused glow behind the pane */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-6 -inset-y-10 bg-[radial-gradient(closest-side,rgb(47_124_120/0.42),rgb(143_191_165/0.25)_55%,transparent)] lg:-inset-16"
          />
          <motion.div
            className="relative mx-auto max-w-[560px]"
            initial={{ opacity: 0, y: 30, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 1.2, delay: 0.15, ease }}
          >
            <div className="relative aspect-[4/5] overflow-hidden rounded-[28px] bg-sky shadow-[var(--shadow-glow)] ring-1 ring-white/70 sm:rounded-[36px] lg:aspect-[5/6]">
              <motion.div className="absolute inset-0" style={{ scale }}>
                <picture>
                  <source media="(min-width: 1024px)" srcSet={desktopSet} sizes="(min-width: 1240px) 600px, 50vw" />
                  <source srcSet={portraitSet} sizes="100vw" />
                  <img {...img} alt={media.hero.alt} className="absolute inset-0 size-full object-cover lg:object-[66%_50%]" />
                </picture>
              </motion.div>
              {/* calm colour under the chip */}
              <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-teal-night/35 to-transparent" />
              <span className="glass absolute right-3 top-3 rounded-full px-3 py-1 text-[0.6875rem] font-medium text-ink-soft sm:right-4 sm:top-4">
                Concept render
              </span>

              {/* product chip */}
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 1, ease }}
                className="absolute inset-x-3 bottom-3 sm:inset-x-auto sm:bottom-4 sm:right-4 sm:w-[320px]"
              >
                <Link href="/#product" className="glass group flex items-center gap-3 rounded-[18px] p-2.5 pr-3 transition hover:bg-white/85">
                  <span className="relative size-14 shrink-0 overflow-hidden rounded-[12px] bg-mist">
                    <Image src={variant.images[0].src} alt="" fill sizes="56px" className="object-cover" />
                  </span>
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block truncate text-sm font-medium">{product.name}</span>
                    <span className="mt-1 block text-xs text-muted">
                      <span className="font-medium tabular-nums text-teal">{formatPrice(variant.priceCents)}</span>
                      {product.pricing.isPlaceholder && " · demo price"} · {product.variants.length} finishes
                    </span>
                  </span>
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-teal text-white transition-transform duration-300 group-hover:translate-x-0.5">
                    <ArrowRight className="size-4" strokeWidth={2} aria-hidden="true" />
                  </span>
                </Link>
              </motion.div>
            </div>

            {/* the device itself, floating off the pane (wide screens) */}
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute -left-[17%] bottom-[16%] hidden w-[40%] lg:block"
              initial={{ opacity: 0, x: -30, rotate: -6 }}
              animate={{ opacity: 1, x: 0, rotate: 0 }}
              transition={{ duration: 1.3, delay: 0.5, ease }}
            >
              <div className="animate-float">
                <Image src={media.hero.cutout} alt="" sizes="320px" className="h-auto w-full drop-shadow-[0_30px_30px_rgb(15_59_61/0.35)]" />
              </div>
            </motion.div>
          </motion.div>
        </div>
      </div>

    </section>
  );
}
