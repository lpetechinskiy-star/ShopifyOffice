import { Check, Minus } from "lucide-react";

import { media } from "@/data/media";
import { BeforeAfter } from "./BeforeAfter";
import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";

const before = ["Ladders, stretching and awkward angles", "Dust and water spots that build up between cleans", "A free afternoon set aside for a chore"];
const after = ["Place it on the glass and press start", "It works across the pane while you get on with your day", "A routine simple enough to keep up"];

export function ProblemSolution() {
  return (
    <section id="rethought" aria-labelledby="rethought-title" className="aura aura-cream-left aura-fade py-20 md:py-32">
      <div className="container-page grid gap-12 lg:grid-cols-12 lg:items-center lg:gap-16">
        <div className="lg:col-span-5">
          <Reveal>
            <SectionHeading
              id="rethought-title"
              eyebrow="The idea"
              title="Window Cleaning, Rethought."
              accent="Rethought."
              lead="Big windows bring in the light — and show every mark. Keeping them clear usually means time, effort and a little risk. PUREL is designed to take the repetitive part off your hands."
            />
          </Reveal>
          <Reveal delay={0.1} className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <div className="rounded-[22px] bg-cream-deep/70 p-5 ring-1 ring-line">
              <h3 className="text-sm font-medium text-muted">The usual way</h3>
              <ul className="mt-4 space-y-3">
                {before.map((t) => (
                  <li key={t} className="flex gap-3 text-[0.9375rem] leading-snug text-ink-soft">
                    <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-ink/[0.07]">
                      <Minus className="size-3 text-muted" strokeWidth={2.2} aria-hidden="true" />
                    </span>
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <div className="aura aura-teal rounded-[22px] p-5 text-white shadow-[var(--shadow-lift)]">
              <h3 className="text-sm font-medium text-mint">With PUREL</h3>
              <ul className="mt-4 space-y-3">
                {after.map((t) => (
                  <li key={t} className="flex gap-3 text-[0.9375rem] leading-snug">
                    <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-mint text-teal">
                      <Check className="size-3" strokeWidth={2.6} aria-hidden="true" />
                    </span>
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        </div>
        <Reveal delay={0.05} className="relative lg:col-span-7">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-8 -z-10 bg-[radial-gradient(closest-side,rgb(143_191_165/0.55),transparent)]"
          />
          <div className="rounded-[30px] bg-white/50 p-2 ring-1 ring-white/80 shadow-[var(--shadow-lift)] backdrop-blur-sm sm:p-2.5">
            <BeforeAfter {...media.beforeAfter} />
          </div>
          <p className="mt-4 text-xs text-muted">Illustration rendered for this page. Real-world results depend on the glass and conditions.</p>
        </Reveal>
      </div>
    </section>
  );
}
