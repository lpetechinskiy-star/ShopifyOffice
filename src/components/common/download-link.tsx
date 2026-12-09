/** Plain anchor for API file downloads (not page navigation, so no <Link>). */
export function DownloadLink({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  return (
    <a href={href} download className={className}>
      {children}
    </a>
  );
}
