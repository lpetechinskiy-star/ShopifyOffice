import { Check, Minus } from "lucide-react";

import { media } from "@/data/media";
import { BeforeAfter } from "./BeforeAfter";
import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";

const before = ["Ladders, stretching and awkward angles", "Dust and water spots that build up between cleans", "A free afternoon set aside for a chore"];
const after = ["Place it on the glass and press start", "It works across the pane while you get on with your day", "A routine simple enough to keep up"];

export function ProblemSolution() {
  return (
    <section id="rethought" aria-labelledby="rethought-title" className="py-20 md:py-28">
      <div className="container-page grid gap-12 lg:grid-cols-12 lg:items-center lg:gap-16">
        <div className="lg:col-span-5">
          <Reveal>
            <SectionHeading
              id="rethought-title"
              eyebrow="The idea"
              title="Window Cleaning, Rethought."
              lead="Big windows bring in the light — and show every mark. Keeping them clear usually means time, effort and a little risk. PUREL is designed to take the repetitive part off your hands."
            />
          </Reveal>
          <Reveal delay={0.1} className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <div>
              <h3 className="text-sm font-medium text-muted">The usual way</h3>
              <ul className="mt-3 space-y-3">
                {before.map((t) => (
                  <li key={t} className="flex gap-3 text-[0.9375rem] leading-snug text-ink-soft">
                    <Minus className="mt-0.5 size-4 shrink-0 text-muted" strokeWidth={1.8} aria-hidden="true" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-medium text-ink">With PUREL</h3>
              <ul className="mt-3 space-y-3">
                {after.map((t) => (
                  <li key={t} className="flex gap-3 text-[0.9375rem] leading-snug text-ink">
                    <Check className="mt-0.5 size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        </div>
        <Reveal delay={0.05} className="lg:col-span-7">
          <BeforeAfter {...media.beforeAfter} />
          <p className="mt-3 text-xs text-muted">Illustration rendered for this page. Real-world results depend on the glass and conditions.</p>
        </Reveal>
      </div>
    </section>
  );
}
