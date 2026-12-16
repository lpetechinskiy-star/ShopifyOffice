import type { Metadata } from "next";
import { SiteLink as Link } from "@/components/SiteLink";
import { notFound } from "next/navigation";

import { getInfoPage, infoPages } from "@/data/policies";

export const dynamicParams = false;

export function generateStaticParams() {
  return infoPages.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const page = getInfoPage((await params).slug);
  return page ? { title: page.title, description: page.intro } : {};
}

export default async function InfoPage({ params }: { params: Promise<{ slug: string }> }) {
  const page = getInfoPage((await params).slug);
  if (!page) notFound();
  return (
    <article className="container-page max-w-3xl py-16 md:py-24">
      <Link href="/" className="text-sm text-muted hover:text-ink">
        ← Back to home
      </Link>
      <h1 className="mt-6 text-title font-semibold">{page.title}</h1>
      <p className="mt-5 text-lg leading-relaxed text-muted">{page.intro}</p>
      <div className="mt-12 space-y-10">
        {page.sections.map((s) => (
          <section key={s.heading}>
            <h2 className="text-lg font-semibold tracking-[-0.015em]">{s.heading}</h2>
            <p className="mt-3 leading-relaxed text-ink-soft">{s.body}</p>
          </section>
        ))}
      </div>
    </article>
  );
}
