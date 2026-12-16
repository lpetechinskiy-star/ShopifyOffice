import Image from "next/image";

import { media } from "@/data/media";
import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";

const steps = [
  {
    n: "01",
    title: "Position",
    body: "Attach the safety tether, then place PUREL flat on the glass as shown in the included guide.",
    image: media.steps.position,
  },
  {
    n: "02",
    title: "Start",
    body: "Press the control once to begin a cleaning cycle. The status light shows that it's working.",
    image: media.steps.start,
  },
  {
    n: "03",
    title: "Let it clean",
    body: "PUREL moves across the pane in an organised pattern. When the cycle ends, lift it off — that's it.",
    image: media.steps.clean,
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" aria-labelledby="how-title" className="bg-mist py-20 md:py-28">
      <div className="container-page">
        <Reveal>
          <SectionHeading
            id="how-title"
            eyebrow="How it works"
            title="Simple by Design."
            lead="Three steps from box to clearer glass. No complicated setup, no learning curve."
          />
        </Reveal>
        <ol className="mt-12 grid gap-5 md:mt-16 md:grid-cols-3 md:gap-6">
          {steps.map((s, i) => (
            <Reveal key={s.n} as="li" delay={i * 0.08} className="card overflow-hidden">
              <div className="relative aspect-[4/3] bg-sky">
                <Image src={s.image.src} alt={s.image.alt} fill sizes="(min-width: 768px) 32vw, 100vw" className="object-cover" />
              </div>
              <div className="p-6 md:p-7">
                <p className="font-mono text-xs tracking-wider text-muted">
                  <span className="sr-only">Step </span>
                  {s.n}
                </p>
                <h3 className="mt-2 text-xl font-semibold tracking-[-0.015em]">{s.title}</h3>
                <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted">{s.body}</p>
              </div>
            </Reveal>
          ))}
        </ol>
        <p className="mt-6 text-xs text-muted">Steps are illustrative. Follow the user manual supplied with your device for exact setup and safety instructions.</p>
      </div>
    </section>
  );
}
