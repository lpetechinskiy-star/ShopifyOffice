import Image from "next/image";
import { House, Power, Shapes, Sparkles } from "lucide-react";

import { features } from "@/data/features";
import { media } from "@/data/media";
import { product } from "@/data/product";
import { cn } from "@/lib/utils";
import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";

const icons = { sparkles: Sparkles, power: Power, shapes: Shapes, home: House };

/* one composition per card, coordinated rather than identical */
const looks = [
  {
    card: "aura aura-teal grain text-white sm:col-span-2 lg:row-span-2 min-h-[320px] lg:min-h-[460px]",
    icon: "bg-mint text-teal",
    body: "text-white/75",
  },
  { card: "bg-mint/55 ring-1 ring-white/70 lg:col-span-2", icon: "bg-teal text-white", body: "text-ink-soft" },
  { card: "bg-paper shadow-[var(--shadow-soft)]", icon: "bg-coral-soft text-[#a4532f]", body: "text-muted" },
  { card: "bg-gradient-to-br from-white to-mist ring-1 ring-white shadow-[var(--shadow-soft)]", icon: "bg-mint/70 text-teal", body: "text-muted" },
];

export function Features() {
  return (
    <section id="technology" aria-labelledby="technology-title" className="aura aura-cream-left aura-fade py-20 md:py-32">
      <div className="container-page">
        <Reveal>
          <SectionHeading
            id="technology-title"
            eyebrow="Our technology"
            title="Thoughtful Technology for Everyday Living."
            accent="Everyday Living."
            lead="Every detail of PUREL is designed around one question: how do we make this simpler?"
          />
        </Reveal>
        <ul className="mt-12 grid gap-4 sm:grid-cols-2 md:mt-16 lg:grid-cols-4 lg:gap-5">
          {features.map((f, i) => {
            const Icon = icons[f.icon];
            const look = looks[i % looks.length];
            const hero = i === 0;
            return (
              <Reveal key={f.id} as="li" delay={i * 0.07} className={cn("relative flex flex-col overflow-hidden rounded-[26px] p-6 md:p-8", look.card)}>
                <span className={cn("relative z-10 grid size-12 place-items-center rounded-[15px]", look.icon)}>
                  <Icon className="size-[22px]" strokeWidth={1.6} aria-hidden="true" />
                </span>
                <div className={cn("relative z-10", hero ? "mt-auto max-w-[19rem] pt-10" : "mt-8")}>
                  <h3 className={cn("font-semibold tracking-[-0.02em]", hero ? "text-[1.75rem] leading-tight md:text-[2rem]" : "text-lg")}>{f.title}</h3>
                  <p className={cn("mt-2 text-[0.9375rem] leading-relaxed", look.body)}>{f.body}</p>
                </div>
                {hero && (
                  <div aria-hidden="true" className="pointer-events-none absolute -right-[8%] top-[10%] w-[58%] max-w-[300px] sm:w-[44%] lg:-right-[6%] lg:top-[12%] lg:w-[64%]">
                    <div className="animate-float [animation-delay:-2s]">
                      <Image src={media.hero.cutout} alt="" sizes="330px" className="h-auto w-full drop-shadow-[0_24px_30px_rgb(11_47_49/0.5)]" />
                    </div>
                  </div>
                )}
                {i === 1 && (
                  <span aria-hidden="true" className="pointer-events-none absolute -bottom-10 -right-10 size-40 rounded-full border-[18px] border-white/40" />
                )}
              </Reveal>
            );
          })}
        </ul>

        <Reveal className="mt-12 overflow-hidden rounded-[26px] bg-paper shadow-[var(--shadow-soft)] md:mt-16">
          <div className="flex flex-col gap-2 bg-gradient-to-r from-mist to-mint/40 px-6 py-5 md:flex-row md:items-baseline md:justify-between md:px-8">
            <h3 className="text-lg font-semibold tracking-[-0.015em]">Specifications</h3>
            <p className="text-sm text-muted">Final figures will be published once confirmed.</p>
          </div>
          <dl className="grid gap-x-10 px-6 pb-4 sm:grid-cols-2 md:px-8 lg:grid-cols-3">
            {product.specs.map((s) => (
              <div key={s.label} className="flex items-baseline justify-between gap-4 border-b border-line py-4">
                <dt className="text-[0.9375rem] text-ink-soft">{s.label}</dt>
                <dd className={s.value ? "text-right text-[0.9375rem]" : "text-right text-sm text-teal-bright"}>{s.value ?? "To be confirmed"}</dd>
              </div>
            ))}
          </dl>
        </Reveal>
      </div>
    </section>
  );
}
