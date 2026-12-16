import Image from "next/image";

import { media } from "@/data/media";
import { cn } from "@/lib/utils";
import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";

const steps = [
  {
    n: "01",
    title: "Position",
    body: "Attach the safety tether, then place PUREL flat on the glass as shown in the included guide.",
    image: media.steps.position,
    surface: "bg-paper shadow-[var(--shadow-soft)]",
  },
  {
    n: "02",
    title: "Start",
    body: "Press the control once to begin a cleaning cycle. The status light shows that it's working.",
    image: media.steps.start,
    surface: "bg-mint/55 ring-1 ring-white/70",
  },
  {
    n: "03",
    title: "Let it clean",
    body: "PUREL moves across the pane in an organised pattern. When the cycle ends, lift it off — that's it.",
    image: media.steps.clean,
    surface: "aura aura-teal text-white shadow-[var(--shadow-lift)]",
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" aria-labelledby="how-title" className="aura aura-mint aura-fade py-24 md:py-32">
      <div className="container-page">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <Reveal>
            <SectionHeading
              id="how-title"
              eyebrow="How it works"
              title="Simple by Design."
              accent="by Design."
              lead="Three steps from box to clearer glass. No complicated setup, no learning curve."
            />
          </Reveal>
          {/* a quiet progress rail echoing the three steps */}
          <div className="hidden items-center gap-2 pb-2 md:flex" aria-hidden="true">
            {steps.map((s, i) => (
              <span key={s.n} className="flex items-center gap-2">
                <span className={cn("grid size-9 place-items-center rounded-full text-xs font-semibold", i === 2 ? "bg-teal text-white" : "bg-white text-teal")}>{s.n}</span>
                {i < steps.length - 1 && <span className="h-px w-10 bg-teal/30" />}
              </span>
            ))}
          </div>
        </div>
        <ol className="mt-12 grid gap-5 md:mt-16 md:grid-cols-3 md:gap-6">
          {steps.map((s, i) => {
            const dark = i === 2;
            return (
              <Reveal key={s.n} as="li" delay={i * 0.1} className={cn("group flex flex-col overflow-hidden rounded-[26px] p-2.5", s.surface)}>
                <div className="relative aspect-[4/3] overflow-hidden rounded-[18px] bg-sky">
                  <Image
                    src={s.image.src}
                    alt={s.image.alt}
                    fill
                    sizes="(min-width: 768px) 32vw, 100vw"
                    className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                  />
                  <span
                    className={cn(
                      "absolute left-3 top-3 grid size-11 place-items-center rounded-full font-serif text-xl italic",
                      dark ? "bg-mint text-teal" : "glass text-teal",
                    )}
                  >
                    <span className="sr-only">Step </span>
                    {i + 1}
                  </span>
                </div>
                <div className="px-3.5 pb-4 pt-5 md:px-4 md:pb-5">
                  <h3 className="flex items-baseline gap-3 text-xl font-semibold tracking-[-0.02em]">
                    <span className={cn("font-mono text-xs font-normal", dark ? "text-mint" : "text-teal/70")} aria-hidden="true">
                      {s.n}
                    </span>
                    {s.title}
                  </h3>
                  <p className={cn("mt-2 text-[0.9375rem] leading-relaxed", dark ? "text-white/75" : "text-muted")}>{s.body}</p>
                </div>
              </Reveal>
            );
          })}
        </ol>
        <p className="mt-6 text-xs text-muted">Steps are illustrative. Follow the user manual supplied with your device for exact setup and safety instructions.</p>
      </div>
    </section>
  );
}
