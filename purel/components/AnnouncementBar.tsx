import { site } from "@/data/site";

export function AnnouncementBar() {
  return (
    <div className="bg-teal text-white">
      <p className="container-page flex min-h-9 items-center justify-center py-2 text-center text-[0.8125rem] tracking-[0.01em] text-white/90">
        <span className="mr-2.5 inline-block size-1.5 shrink-0 rounded-full bg-coral" aria-hidden="true" />
        {site.announcement}
      </p>
    </div>
  );
}
