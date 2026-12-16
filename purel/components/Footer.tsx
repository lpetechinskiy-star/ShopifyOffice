import { SiteLink as Link } from "@/components/SiteLink";

import { footerNav } from "@/data/navigation";
import { site } from "@/data/site";
import { Logo } from "./Logo";

export function Footer() {
  const social = site.social.filter((s) => s.href);
  return (
    <footer className="border-t border-line bg-paper">
      <div className="container-page grid grid-cols-2 gap-10 py-14 md:grid-cols-12 md:py-16">
        <div className="col-span-2 md:col-span-5">
          <Logo />
          <p className="mt-4 text-sm font-medium">{site.tagline}</p>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted">{site.description}</p>
        </div>
        {footerNav.map((group) => (
          <nav key={group.title} aria-label={group.title} className="md:col-span-2">
            <h2 className="text-sm font-medium">{group.title}</h2>
            <ul className="mt-4 space-y-3">
              {group.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-sm text-muted transition-colors hover:text-ink">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
        {social.length > 0 && (
          <nav aria-label="Social" className="col-span-2 md:col-span-3">
            <h2 className="text-sm font-medium">Follow</h2>
            <ul className="mt-4 space-y-3">
              {social.map((s) => (
                <li key={s.label}>
                  <a href={s.href} target="_blank" rel="noopener noreferrer" className="text-sm text-muted transition-colors hover:text-ink">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
      <div className="container-page overflow-hidden" aria-hidden="true">
        <p className="-mb-[0.18em] select-none text-center text-[clamp(5rem,23vw,21rem)] font-semibold leading-none tracking-[0.04em] text-ink/[0.06]">
          PUREL
        </p>
      </div>
      <div className="border-t border-line">
        <div className="container-page flex flex-col gap-2 py-6 text-xs text-muted md:flex-row md:justify-between">
          <p>
            © {new Date().getFullYear()} {site.name}. Demo storefront — no real orders are processed.
          </p>
          <p>{site.imageryNote}</p>
        </div>
      </div>
    </footer>
  );
}
