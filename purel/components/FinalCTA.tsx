import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { SiteLink as Link } from "@/components/SiteLink";

import { media } from "@/data/media";
import { Reveal } from "./Reveal";

/** Closing call to action: the richest teal-and-mint composition on the page. */
export function FinalCTA() {
  return (
    <section aria-labelledby="cta-title" className="py-20 md:py-28">
      <div className="container-page">
        <Reveal className="aura aura-cta aura-drift grain rounded-[32px] text-white shadow-[var(--shadow-glow)] md:rounded-[40px]">
          <div className="relative z-10 grid items-center gap-8 p-7 sm:p-10 lg:grid-cols-12 lg:gap-6 lg:p-14">
            <div className="lg:col-span-5">
              <p className="eyebrow eyebrow-light">Smart living, made simple</p>
              <h2 id="cta-title" className="mt-5 text-title font-semibold text-balance">
                Make Your Home a <span className="accent text-[1.08em] !text-mint">Little Smarter.</span>
              </h2>
              <p className="mt-5 max-w-md text-[1.0625rem] leading-relaxed text-white/75">Discover a more convenient approach to everyday window care.</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link href="/#product" className="btn btn-light group px-7">
                  Explore the Product
                  <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" strokeWidth={2} aria-hidden="true" />
                </Link>
                <Link href="/#faq" className="btn btn-ghost-light px-7">
                  Read the FAQ
                </Link>
              </div>
            </div>
            <div className="relative lg:col-span-7">
              <div className="relative aspect-[4/3] overflow-hidden rounded-[24px] ring-1 ring-white/30 sm:aspect-[16/9] lg:aspect-[4/3] lg:rounded-[28px]">
                <Image src={media.cta.src} alt={media.cta.alt} fill sizes="(min-width: 1024px) 640px, 100vw" className="object-cover object-[70%_50%]" />
                <span className="glass absolute left-3 top-3 rounded-full px-3 py-1 text-[0.6875rem] font-medium text-ink-soft">Concept render</span>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
