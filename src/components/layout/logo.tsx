/**
 * The «88» mark: the name set in Space Grotesk 700, tight (−0.06em), light
 * on a dark square plaque, with a small green dot at its top right.
 * `size` is the plaque's side in pixels; everything scales with it.
 */
export function LogoMark({
  size = 38,
  className,
}: {
  size?: number;
  className?: string;
}) {
  const k = size / 38;
  return (
    <span
      aria-hidden
      className={className}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        width: size,
        height: size,
        borderRadius: 11 * k,
        background: "#1b1917",
        border: "1px solid #2e2a27",
      }}
    >
      <span
        style={{
          position: "relative",
          fontFamily: '"Space Grotesk", var(--font-display)',
          fontWeight: 700,
          fontSize: 17 * k,
          lineHeight: 1,
          letterSpacing: "-0.06em",
          // the last letter's negative spacing, and room for the dot
          paddingRight: `calc(0.06em + ${4 * k}px)`,
          color: "#efebe4",
        }}
      >
        88
        <span
          style={{
            position: "absolute",
            top: -1 * k,
            right: 0,
            width: 4.5 * k,
            height: 4.5 * k,
            borderRadius: "50%",
            background: "#9ecd58",
          }}
        />
      </span>
    </span>
  );
}
