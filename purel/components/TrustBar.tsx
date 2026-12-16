import { trustPoints } from "@/data/trust";
import { Reveal } from "./Reveal";

/** Four store promises on a glass card that overlaps the bottom of the hero. */
export function TrustBar() {
  return (
    <section aria-label="Our promises" className="relative z-10 -mt-12 md:-mt-16">
      <div className="container-page">
        <Reveal className="glass rounded-[28px] p-2 sm:p-3">
          <ul className="grid grid-cols-2 gap-1 lg:grid-cols-4">
            {trustPoints.map(({ icon: Icon, title, body }, i) => (
              <li
                key={title}
                className="flex flex-col gap-3 rounded-[20px] p-3.5 transition-colors duration-300 hover:bg-white/70 sm:flex-row sm:gap-4 sm:p-4 md:p-5"
              >
                <span
                  className={
                    i % 2
                      ? "grid size-11 shrink-0 place-items-center rounded-[14px] bg-teal text-mint"
                      : "grid size-11 shrink-0 place-items-center rounded-[14px] bg-mint/70 text-teal"
                  }
                >
                  <Icon className="size-5" strokeWidth={1.7} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[0.9375rem] font-medium leading-snug tracking-[-0.01em] sm:text-base">{title}</p>
                  <p className="mt-1 text-[0.8125rem] leading-relaxed text-muted sm:text-sm">{body}</p>
                </div>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}
