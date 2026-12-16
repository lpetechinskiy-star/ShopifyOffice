import { site } from "@/data/site";

export function AnnouncementBar() {
  return (
    <div className="bg-ink text-white">
      <p className="container-page flex min-h-9 items-center justify-center py-2 text-center text-[0.8125rem] tracking-[0.01em] text-white/85">
        {site.announcement}
      </p>
    </div>
  );
}
