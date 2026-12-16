import { MessageSquareText } from "lucide-react";

import { reviews } from "@/data/reviews";
import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";

const date = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" });

export function Reviews() {
  return (
    <section id="reviews" aria-labelledby="reviews-title" className="aura aura-cream-right aura-fade py-20 md:py-32">
      <div className="container-page">
        <Reveal>
          <SectionHeading id="reviews-title" eyebrow="Reviews" title="Made for Modern Living." accent="Modern Living." />
        </Reveal>
        {reviews.length === 0 ? (
          <Reveal delay={0.08} className="mt-12 flex flex-col items-start gap-6 rounded-[28px] border border-dashed border-teal/30 bg-gradient-to-br from-white/80 to-mist/80 p-8 md:mt-16 md:flex-row md:items-center md:p-10">
            <span className="grid size-14 shrink-0 place-items-center rounded-[18px] bg-teal shadow-[var(--shadow-lift)]">
              <MessageSquareText className="size-6 text-mint" strokeWidth={1.6} aria-hidden="true" />
            </span>
            <div>
              <p className="text-lg font-semibold tracking-[-0.015em]" data-testid="reviews-empty">
                No reviews yet
              </p>
              <p className="mt-1 max-w-xl text-[0.9375rem] leading-relaxed text-muted">
                PUREL is new. Reviews from customers who have bought and used it will appear here once the first orders have been delivered.
              </p>
            </div>
          </Reveal>
        ) : (
          <ul className="mt-12 grid gap-4 md:mt-16 md:grid-cols-2 lg:grid-cols-3">
            {reviews.map((r) => (
              <li key={r.id} className="card p-6 ring-1 ring-white">
                <p className="text-sm text-muted">
                  <span className="sr-only">Rating: </span>
                  {r.rating} out of 5
                </p>
                <p className="mt-3 font-medium">{r.title}</p>
                <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-soft">{r.body}</p>
                <p className="mt-4 text-sm text-muted">
                  {r.author} · {date.format(new Date(r.date))}
                  {r.verifiedPurchase && " · Verified purchase"}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
