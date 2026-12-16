import { trustPoints } from "@/data/trust";
import { Reveal } from "./Reveal";

export function TrustBar() {
  return (
    <section aria-label="Our promises" className="border-y border-line bg-paper">
      <ul className="container-page grid grid-cols-1 gap-x-8 gap-y-6 py-8 min-[480px]:grid-cols-2 md:py-10 lg:grid-cols-4">
        {trustPoints.map(({ icon: Icon, title, body }, i) => (
          <Reveal key={title} as="li" delay={i * 0.05} className="flex gap-4">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-mist text-ink">
              <Icon className="size-5" strokeWidth={1.6} aria-hidden="true" />
            </span>
            <div>
              <p className="font-medium tracking-[-0.01em]">{title}</p>
              <p className="mt-0.5 text-sm leading-relaxed text-muted">{body}</p>
            </div>
          </Reveal>
        ))}
      </ul>
    </section>
  );
}
