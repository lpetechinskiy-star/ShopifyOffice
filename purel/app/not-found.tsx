import { SiteLink as Link } from "@/components/SiteLink";

export default function NotFound() {
  return (
    <div className="aura aura-hero aura-fade">
    <div className="container-page flex min-h-[60vh] flex-col items-start justify-center py-24">
      <p className="eyebrow">404</p>
      <h1 className="mt-4 text-title font-semibold">This page isn&apos;t here.</h1>
      <p className="mt-4 text-muted">The link may be out of date.</p>
      <Link href="/" className="btn btn-primary mt-8">
        Back to PUREL
      </Link>
    </div>
    </div>
  );
}
