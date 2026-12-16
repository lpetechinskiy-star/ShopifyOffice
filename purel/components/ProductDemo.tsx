"use client";

import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { Play } from "lucide-react";
import { useRef, useState } from "react";

import { media } from "@/data/media";
import { Reveal } from "./Reveal";
import { ScrollStory } from "./ScrollStory";
import { SectionHeading } from "./SectionHeading";

/**
 * Product video. Nothing is downloaded until the visitor presses play
 * (preload="none"); then native controls take over (incl. fullscreen).
 */
export function ProductDemo() {
  const video = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);
  const { src, poster, title, caption } = media.video;

  const start = async () => {
    setStarted(true);
    try {
      await video.current?.play();
    } catch {
      // playback blocked or failed: native controls stay available
    }
  };

  return (
    <section id="demo" aria-labelledby="demo-title" className="aura aura-cream-right aura-fade pt-20 pb-20 md:pt-32 md:pb-32">
      <div className="container-page">
        <Reveal>
          <SectionHeading
            id="demo-title"
            eyebrow="See it in motion"
            title="One window, one quiet cycle."
            accent="one quiet cycle."
            lead="Keep scrolling to watch PUREL work across the glass."
            align="center"
          />
        </Reveal>
      </div>
      <ScrollStory />
      <div className="container-page">
        <Reveal className="mx-auto mt-16 max-w-5xl md:mt-20">
          <h3 className="mb-6 text-center text-2xl font-semibold tracking-[-0.025em]">
            Prefer to <span className="accent text-[1.1em]">watch it play?</span>
          </h3>
          <div className="rounded-[32px] bg-white/50 p-2 ring-1 ring-white/80 shadow-[var(--shadow-glow)] backdrop-blur-sm">
          <div className="relative aspect-video overflow-hidden rounded-[24px] bg-teal-night">
            <video
              ref={video}
              className="absolute inset-0 size-full object-cover"
              src={src}
              poster={poster.src}
              preload="none"
              playsInline
              controls={started}
              aria-label={title}
              data-testid="demo-video"
            >
              Your browser can&apos;t play this video.
            </video>
            <AnimatePresence>
              {!started && (
                <motion.button
                  type="button"
                  onClick={start}
                  aria-label={`Play video: ${title}`}
                  className="group absolute inset-0 grid place-items-center"
                  initial={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25 }}
                >
                  <Image src={poster} alt="" fill sizes="(min-width: 1024px) 1024px, 100vw" className="object-cover" />
                  <span className="absolute inset-0 bg-teal-night/15 transition-colors group-hover:bg-teal-night/25" />
                  <span className="relative grid size-[76px] place-items-center rounded-full bg-teal text-white shadow-[0_0_0_10px_rgb(255_255_255/0.35),var(--shadow-lift)] transition-transform duration-300 group-hover:scale-105 group-active:scale-95 md:size-[92px]">
                    <Play className="ml-1 size-7 fill-current md:size-8" strokeWidth={1.5} aria-hidden="true" />
                  </span>
                  <span className="absolute bottom-3 left-3 glass rounded-full px-3 py-1 text-[0.6875rem] font-medium text-ink-soft">
                    Concept animation
                  </span>
                </motion.button>
              )}
            </AnimatePresence>
          </div>
          </div>
          <p className="mt-4 text-center text-xs text-muted">{caption}</p>
        </Reveal>
      </div>
    </section>
  );
}
