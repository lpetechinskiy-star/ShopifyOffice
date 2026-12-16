"use client";

import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { useEffect, useRef, useState } from "react";

import { media } from "@/data/media";
import { useMounted } from "@/lib/use-media";
import { cn } from "@/lib/utils";

const captions = [
  { title: "Place it on the glass.", body: "Tether attached, PUREL sits flat on the pane." },
  { title: "Start one cycle.", body: "A single press. The status light confirms it's working." },
  { title: "It takes care of the rest.", body: "Row by row across the window, while you get on with your day." },
];

/**
 * A concept animation driven by the page's own scroll: the section is taller
 * than the screen and the picture stays pinned while the frames advance.
 * Scrolling is never taken over; with reduced motion it is a still image.
 */
export function ScrollStory() {
  const { frameCount, frame, width, height } = media.story;
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const frames = useRef<HTMLImageElement[]>([]);
  const current = useRef(0);
  const [loaded, setLoaded] = useState(0);
  const [step, setStep] = useState(0);
  // the server cannot know the preference: decide only after hydration
  const mounted = useMounted();
  const prefersReduced = useReducedMotion();
  const reduce = mounted && prefersReduced === true;
  const { scrollYProgress } = useScroll({ target: box, offset: ["start start", "end end"] });
  const bar = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);

  const draw = (i: number) => {
    const c = canvas.current;
    const img = frames.current[i];
    if (!c || !img?.complete || !img.naturalWidth) return;
    c.getContext("2d")?.drawImage(img, 0, 0, width, height);
  };

  // load the frames once the section is near
  useEffect(() => {
    const el = box.current;
    if (!el || reduce) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting || frames.current.length) return;
        io.disconnect();
        for (let i = 0; i < frameCount; i++) {
          const img = new Image();
          img.decoding = "async";
          img.onload = () => {
            setLoaded((n) => n + 1);
            if (i === 0 || i === current.current) draw(i);
          };
          img.src = frame(i);
          frames.current[i] = img;
        }
      },
      { rootMargin: "100% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduce]);

  useMotionValueEvent(scrollYProgress, "change", (p) => {
    const i = Math.min(frameCount - 1, Math.max(0, Math.round(p * (frameCount - 1))));
    setStep(p < 0.3 ? 0 : p < 0.6 ? 1 : 2);
    if (i !== current.current) {
      current.current = i;
      requestAnimationFrame(() => draw(i));
    }
  });

  if (reduce) {
    return (
      <div className="container-page">
        <div className="mx-auto max-w-5xl overflow-hidden rounded-[28px] bg-teal-night shadow-[var(--shadow-glow)]">
          {/* eslint-disable-next-line @next/next/no-img-element -- a plain frame of the animation */}
          <img src={frame(frameCount - 1)} alt="PUREL partway through a cleaning cycle (concept render)" width={width} height={height} className="h-auto w-full" />
        </div>
        <ol className="mx-auto mt-6 grid max-w-5xl gap-4 md:grid-cols-3">
          {captions.map((c) => (
            <li key={c.title}>
              <p className="font-medium">{c.title}</p>
              <p className="text-sm text-muted">{c.body}</p>
            </li>
          ))}
        </ol>
      </div>
    );
  }

  return (
    <div ref={box} className="relative h-[260vh]" data-testid="scroll-story">
      <div className="sticky top-0 flex h-svh flex-col justify-center py-6">
        <div className="container-page">
          <div className="relative mx-auto max-w-5xl overflow-hidden rounded-[28px] bg-teal-night shadow-[var(--shadow-glow)] ring-1 ring-white/70">
            <canvas ref={canvas} width={width} height={height} className="block aspect-video w-full" aria-label="Concept animation of PUREL cleaning a window, advancing as you scroll" role="img" />
            {loaded < frameCount && (
              <span className="absolute right-3 top-3 glass rounded-full px-3 py-1 text-[0.6875rem] font-medium tabular-nums text-ink-soft">
                Loading {Math.round((loaded / frameCount) * 100)}%
              </span>
            )}
            <span className="glass absolute left-3 top-3 rounded-full px-3 py-1 text-[0.6875rem] font-medium text-ink-soft">Concept animation</span>
            <div className="absolute inset-x-0 bottom-0 h-1.5 bg-white/25">
              <motion.div className="h-full rounded-r-full bg-gradient-to-r from-mint to-coral" style={{ width: bar }} />
            </div>
          </div>
          <div className="relative mx-auto mt-5 grid max-w-5xl gap-3 md:grid-cols-3 md:gap-4">
            {captions.map((c, i) => (
              <div
                key={c.title}
                className={cn(
                  "rounded-[18px] p-4 transition-all duration-500",
                  i === step ? "bg-white/70 opacity-100 shadow-[var(--shadow-soft)]" : "opacity-40 max-md:hidden",
                )}
              >
                <p className={cn("inline-grid size-7 place-items-center rounded-full font-mono text-xs", i === step ? "bg-teal text-white" : "bg-ink/10 text-muted")}>
                  {i + 1}
                </p>
                <p className="mt-2 text-lg font-semibold tracking-[-0.015em]">{c.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted">{c.body}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
