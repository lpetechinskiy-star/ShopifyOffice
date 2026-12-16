import Image from "next/image";
import { SiteLink as Link } from "@/components/SiteLink";

import { media } from "@/data/media";
import { Reveal } from "./Reveal";

export function FinalCTA() {
  return (
    <section aria-labelledby="cta-title" className="py-20 md:py-28">
      <div className="container-page">
        <Reveal className="relative overflow-hidden rounded-[20px] bg-sky">
          <div className="relative aspect-[4/5] sm:aspect-[16/9] lg:aspect-[21/9]">
            <Image src={media.cta.src} alt={media.cta.alt} fill sizes="(min-width: 1240px) 1180px, 100vw" className="object-cover object-[70%_50%]" />
            {/* a soft wash only behind the copy, for legibility */}
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(248_249_250/0.92)_0%,rgb(248_249_250/0.7)_38%,rgb(248_249_250/0)_62%)] sm:bg-[linear-gradient(90deg,rgb(248_249_250/0.94)_0%,rgb(248_249_250/0.78)_36%,rgb(248_249_250/0)_62%)]" />
          </div>
          <div className="absolute inset-0 flex flex-col justify-start p-7 sm:justify-center md:p-12 lg:p-16">
            <div className="max-w-md">
              <h2 id="cta-title" className="text-title font-semibold text-balance">
                Make Your Home a Little Smarter.
              </h2>
              <p className="mt-4 text-[1.0625rem] leading-relaxed text-ink-soft">Discover a more convenient approach to everyday window care.</p>
              <Link href="/#product" className="btn btn-primary mt-7 px-7">
                Explore the Product
              </Link>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
