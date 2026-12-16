import { House, Power, Shapes, Sparkles } from "lucide-react";

import { features } from "@/data/features";
import { product } from "@/data/product";
import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";

const icons = { sparkles: Sparkles, power: Power, shapes: Shapes, home: House };

export function Features() {
  return (
    <section id="technology" aria-labelledby="technology-title" className="py-20 md:py-28">
      <div className="container-page">
        <Reveal>
          <SectionHeading
            id="technology-title"
            eyebrow="Our technology"
            title="Thoughtful Technology for Everyday Living."
            lead="Every detail of PUREL is designed around one question: how do we make this simpler?"
          />
        </Reveal>
        <ul className="mt-12 grid gap-4 sm:grid-cols-2 md:mt-16 lg:grid-cols-4 lg:gap-5">
          {features.map((f, i) => {
            const Icon = icons[f.icon];
            return (
              <Reveal key={f.id} as="li" delay={i * 0.06} className="card flex flex-col p-6 md:p-7">
                <span className="grid size-11 place-items-center rounded-[12px] bg-mist text-ink">
                  <Icon className="size-5" strokeWidth={1.6} aria-hidden="true" />
                </span>
                <h3 className="mt-6 text-lg font-semibold tracking-[-0.015em]">{f.title}</h3>
                <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted">{f.body}</p>
              </Reveal>
            );
          })}
        </ul>

        <Reveal className="mt-12 rounded-[20px] border border-line bg-paper/60 p-6 md:mt-16 md:p-8">
          <div className="flex flex-col gap-2 md:flex-row md:items-baseline md:justify-between">
            <h3 className="text-lg font-semibold tracking-[-0.015em]">Specifications</h3>
            <p className="text-sm text-muted">Final figures will be published once confirmed.</p>
          </div>
          <dl className="mt-6 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
            {product.specs.map((s) => (
              <div key={s.label} className="flex items-baseline justify-between gap-4 border-t border-line py-3.5">
                <dt className="text-[0.9375rem] text-ink-soft">{s.label}</dt>
                <dd className={s.value ? "text-right text-[0.9375rem]" : "text-right text-sm text-muted"}>{s.value ?? "To be confirmed"}</dd>
              </div>
            ))}
          </dl>
        </Reveal>
      </div>
    </section>
  );
}
