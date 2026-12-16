"use client";

import Image, { getImageProps } from "next/image";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { ArrowDown, ArrowRight } from "lucide-react";
import { useRef } from "react";

import { media } from "@/data/media";
import { product } from "@/data/product";
import { useSelection } from "@/lib/selection";
import { formatPrice } from "@/lib/utils";
import { SiteLink as Link } from "./SiteLink";

const ease = [0.22, 1, 0.36, 1] as const;
const headline = "Meet a Better Way to Clean Your Windows.";

/**
 * Full-bleed hero. Wide screens get the landscape render behind the copy;
 * phones and tablets get the portrait composition below it. The picture
 * eases in on load and drifts slightly as the page scrolls.
 */
export function Hero() {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const scale = useTransform(scrollYProgress, [0, 1], [1, reduce ? 1 : 1.1]);
  const copyY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : -60]);
  const { variant } = useSelection();

  const common = { alt: media.hero.alt, quality: 80 };
  const { props: wide } = getImageProps({ ...common, src: media.hero.wide, sizes: "100vw" });
  const {
    props: { srcSet: portraitSrcSet, ...img },
  } = getImageProps({ ...common, src: media.hero.mobile, sizes: "100vw", loading: "eager", fetchPriority: "high" });
  // unoptimised builds (the static preview) return a plain src instead of a srcSet
  const wideSet = wide.srcSet ?? wide.src;
  const portraitSet = portraitSrcSet ?? img.src;

  const words = headline.split(" ");

  return (
    <section ref={ref} id="hero" aria-labelledby="hero-title" className="relative isolate flex flex-col overflow-hidden lg:block lg:min-h-[min(calc(100svh-100px),860px)]">
      {/* picture: below the copy on phones, behind it from 1024px */}
      <div className="order-2 px-3 pb-3 lg:absolute lg:inset-0 lg:p-0">
        <div className="relative aspect-[4/5] overflow-hidden rounded-[20px] bg-sky sm:aspect-[4/3] lg:aspect-auto lg:size-full lg:rounded-none">
          <motion.div className="absolute inset-0" style={{ scale }}>
            <motion.div
              className="absolute inset-0"
              initial={{ opacity: 0, scale: 1.06 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 1.4, ease }}
            >
            <picture>
              <source media="(min-width: 1024px)" srcSet={wideSet} sizes="100vw" />
              <source srcSet={portraitSet} sizes="100vw" />
              <img {...img} alt={media.hero.alt} className="absolute inset-0 size-full object-cover lg:object-[70%_50%]" />
            </picture>
            </motion.div>
          </motion.div>
          {/* a light wash behind the copy on wide screens only */}
          <div className="absolute inset-0 hidden bg-[linear-gradient(90deg,rgb(248_249_250/0.94)_0%,rgb(248_249_250/0.82)_30%,rgb(248_249_250/0)_56%)] lg:block" />
          <span className="absolute left-3 top-3 rounded-full bg-white/85 px-3 py-1 text-[0.6875rem] font-medium text-ink-soft backdrop-blur-sm lg:bottom-5 lg:left-auto lg:right-5 lg:top-auto">
            Concept render
          </span>

          {/* product chip */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.9, ease }}
            className="absolute inset-x-3 bottom-3 sm:inset-x-auto sm:right-4 sm:w-[330px] lg:bottom-14 lg:right-[max(32px,calc((100vw-1240px)/2+32px))]"
          >
            <Link
              href="/#product"
              className="group flex items-center gap-3 rounded-[16px] bg-white/90 p-2.5 pr-4 shadow-[var(--shadow-lift)] backdrop-blur-md transition hover:bg-white"
            >
              <span className="relative size-14 shrink-0 overflow-hidden rounded-[12px] bg-mist">
                <Image src={variant.images[0].src} alt="" fill sizes="56px" className="object-cover" />
              </span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate text-sm font-medium">{product.name}</span>
                <span className="mt-1 block text-xs text-muted">
                  <span className="tabular-nums text-ink">{formatPrice(variant.priceCents)}</span>
                  {product.pricing.isPlaceholder && " · demo price"} · {product.variants.length} finishes
                </span>
              </span>
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ink text-white transition-transform group-hover:translate-x-0.5">
                <ArrowRight className="size-4" strokeWidth={2} aria-hidden="true" />
              </span>
            </Link>
          </motion.div>
        </div>
      </div>

      <motion.div style={{ y: copyY }} className="relative order-1 lg:flex lg:min-h-[inherit] lg:items-center">
        <div className="container-page pb-8 pt-8 md:pt-12 lg:py-24">
          <div className="max-w-[34rem]">
            <motion.p className="eyebrow" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease }}>
              {product.category}
            </motion.p>
            <h1 id="hero-title" className="mt-5 text-display font-semibold text-balance">
              {words.map((w, i) => (
                <span key={i} className="inline-block overflow-hidden pb-[0.08em] align-top">
                  <motion.span
                    className="inline-block"
                    initial={{ y: "105%" }}
                    animate={{ y: 0 }}
                    transition={{ duration: 0.9, delay: 0.08 + i * 0.055, ease }}
                  >
                    {w}
                    {i < words.length - 1 ? " " : ""}
                  </motion.span>
                </span>
              ))}
            </h1>
            <motion.p
              className="mt-6 max-w-md text-[1.0625rem] leading-relaxed text-ink-soft md:text-lg"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.55, ease }}
            >
              Smart technology designed to make everyday window care simpler.
            </motion.p>
            <motion.div
              className="mt-9 flex flex-col gap-3 sm:flex-row"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.65, ease }}
            >
              <Link href="/#product" className="btn btn-primary sm:px-7">
                Explore PUREL
              </Link>
              <Link href="/#how-it-works" className="btn btn-secondary sm:px-7">
                See How It Works
              </Link>
            </motion.div>
          </div>
        </div>
      </motion.div>

      <motion.a
        href="#rethought"
        aria-label="Scroll to the next section"
        className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 text-xs text-muted lg:flex"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.4, duration: 0.8 }}
      >
        <motion.span animate={reduce ? undefined : { y: [0, 6, 0] }} transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}>
          <ArrowDown className="size-4" strokeWidth={1.8} aria-hidden="true" />
        </motion.span>
      </motion.a>
    </section>
  );
}
