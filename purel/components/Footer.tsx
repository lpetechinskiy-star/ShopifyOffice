import { SiteLink as Link } from "@/components/SiteLink";

import { footerNav } from "@/data/navigation";
import { site } from "@/data/site";
import { Logo } from "./Logo";

export function Footer() {
  const social = site.social.filter((s) => s.href);
  return (
    <footer className="aura aura-teal rounded-t-[32px] text-white md:rounded-t-[48px]">
      <div className="container-page relative grid grid-cols-2 gap-10 py-14 md:grid-cols-12 md:py-20">
        <div className="col-span-2 md:col-span-5">
          <Logo tone="light" />
          <p className="mt-5 font-serif text-2xl italic text-mint">{site.tagline}</p>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-white/65">{site.description}</p>
        </div>
        {footerNav.map((group) => (
          <nav key={group.title} aria-label={group.title} className="md:col-span-2">
            <h2 className="text-sm font-medium text-mint">{group.title}</h2>
            <ul className="mt-4 space-y-3">
              {group.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-sm text-white/70 transition-colors hover:text-white">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
        {social.length > 0 && (
          <nav aria-label="Social" className="col-span-2 md:col-span-3">
            <h2 className="text-sm font-medium text-mint">Follow</h2>
            <ul className="mt-4 space-y-3">
              {social.map((s) => (
                <li key={s.label}>
                  <a href={s.href} target="_blank" rel="noopener noreferrer" className="text-sm text-white/70 transition-colors hover:text-white">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
      <div className="container-page relative overflow-hidden" aria-hidden="true">
        <p className="-mb-[0.2em] select-none bg-gradient-to-b from-mint/35 to-mint/0 bg-clip-text text-center text-[clamp(6rem,30vw,26rem)] font-semibold leading-none tracking-[-0.06em] text-transparent">
          purel
        </p>
      </div>
      <div className="relative border-t border-white/10">
        <div className="container-page flex flex-col gap-2 py-6 text-xs text-white/60 md:flex-row md:justify-between">
          <p>
            © {new Date().getFullYear()} {site.name}. Demo storefront — no real orders are processed.
          </p>
          <p>{site.imageryNote}</p>
        </div>
      </div>
    </footer>
  );
}
