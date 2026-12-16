"use client";

import { SiteLink as Link } from "@/components/SiteLink";
import { getImageProps } from "next/image";
import { motion } from "framer-motion";
import { MessageCircle, RotateCcw, Truck } from "lucide-react";

import { media } from "@/data/media";
import { product } from "@/data/product";

const ease = [0.22, 1, 0.36, 1] as const;

const trust = [
  { icon: Truck, label: "Delivery details at checkout" },
  { icon: RotateCcw, label: "Clear return policy" },
  { icon: MessageCircle, label: "Answers in our FAQ" },
];

export function Hero() {
  // Art direction: a dedicated portrait composition for phones, landscape for wider screens.
  const common = { alt: media.hero.alt, quality: 80 };
  const { props: desktop } = getImageProps({ ...common, src: media.hero.desktop, sizes: "(min-width: 1024px) 58vw, 100vw" });
  const {
    props: { srcSet: mobileSrcSet, ...img },
  } = getImageProps({ ...common, src: media.hero.mobile, sizes: "100vw", loading: "eager", fetchPriority: "high" });

  // unoptimised builds (the static preview) return a plain src instead of a srcSet
  const desktopSet = desktop.srcSet ?? desktop.src;
  const mobileSet = mobileSrcSet ?? img.src;

  return (
    <section id="hero" aria-labelledby="hero-title" className="relative overflow-hidden pb-10 pt-6 md:pb-16 md:pt-10">
      <div className="container-page grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-5">
          <motion.p
            className="eyebrow"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease }}
          >
            {product.category}
          </motion.p>
          <motion.h1
            id="hero-title"
            className="mt-4 text-display font-semibold text-balance"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, delay: 0.06, ease }}
          >
            Meet a Better Way to Clean Your Windows.
          </motion.h1>
          <motion.p
            className="mt-5 max-w-md text-[1.0625rem] leading-relaxed text-muted md:text-lg"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, delay: 0.14, ease }}
          >
            Smart technology designed to make everyday window care simpler.
          </motion.p>
          <motion.div
            className="mt-8 flex flex-col gap-3 sm:flex-row"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, delay: 0.22, ease }}
          >
            <Link href="/#product" className="btn btn-primary sm:px-7">
              Explore PUREL
            </Link>
            <Link href="/#how-it-works" className="btn btn-secondary sm:px-7">
              See How It Works
            </Link>
          </motion.div>
          <motion.ul
            className="mt-8 hidden flex-wrap gap-x-6 gap-y-3 text-sm text-muted lg:flex"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.4 }}
          >
            {trust.map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-2">
                <Icon className="size-4" strokeWidth={1.6} aria-hidden="true" />
                {label}
              </li>
            ))}
          </motion.ul>
        </div>

        <motion.div
          className="relative lg:col-span-7"
          initial={{ opacity: 0, scale: 1.02 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1.1, delay: 0.1, ease }}
        >
          <div className="relative aspect-[4/5] overflow-hidden rounded-[20px] bg-sky shadow-[var(--shadow-lift)] sm:aspect-[4/3]">
            <picture>
              <source media="(min-width: 640px)" srcSet={desktopSet} sizes="(min-width: 1024px) 58vw, 100vw" />
              <source srcSet={mobileSet} sizes="100vw" />
              <img {...img} alt={media.hero.alt} className="absolute inset-0 size-full object-cover" />
            </picture>
            <span className="absolute bottom-3 left-3 rounded-full bg-white/85 px-3 py-1 text-[0.6875rem] font-medium text-ink-soft backdrop-blur-sm">
              Concept render
            </span>
          </div>
        </motion.div>

        <ul className="grid grid-cols-1 gap-3 text-sm text-muted min-[420px]:grid-cols-3 lg:hidden">
          {trust.map(({ icon: Icon, label }) => (
            <li key={label} className="flex items-center gap-2 min-[420px]:flex-col min-[420px]:text-center">
              <Icon className="size-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
              {label}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
