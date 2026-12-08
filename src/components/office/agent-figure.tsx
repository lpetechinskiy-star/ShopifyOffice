import type { AgentAppearance, DeskProp, HairStyle } from "@/lib/agents/registry";
import { cn } from "@/lib/utils";

/**
 * A seated agent at a desk with a laptop, drawn as a light 2.5D SVG.
 * Motion is CSS-only and switched on exclusively by `working`, which callers
 * derive from a real task in status "working".
 */

const DESK_TOP = "oklch(0.93 0.022 75)";
const DESK_EDGE = "oklch(0.86 0.032 70)";
const DESK_LEG = "oklch(0.42 0.01 270)";
const CHAIR = "oklch(0.4 0.012 270)";
const LAPTOP = "oklch(0.86 0.006 260)";
const LAPTOP_EDGE = "oklch(0.78 0.008 260)";

function HairBack({ style, color }: { style: HairStyle; color: string }) {
  switch (style) {
    case "bob":
      return <path d="M82.5 58 Q82 78 88 80 L112 80 Q118 78 117.5 58 Z" fill={color} />;
    case "long":
      return <path d="M82 58 Q80 86 84 94 L116 94 Q120 86 118 58 Z" fill={color} />;
    case "curly":
      return (
        <g fill={color}>
          <circle cx="85" cy="64" r="5.5" />
          <circle cx="115" cy="64" r="5.5" />
        </g>
      );
    default:
      return null;
  }
}

function HairFront({ style, color }: { style: HairStyle; color: string }) {
  const cap = "M84.6 61 C84 49 91 44.5 100 44.5 C109 44.5 116 49 115.4 61 C111 54.5 106 52.8 100 52.8 C94 52.8 89 54.5 84.6 61 Z";
  switch (style) {
    case "buzz":
      return (
        <path
          d="M85.5 58 C86 48.5 92 46 100 46 C108 46 114 48.5 114.5 58 C110 52.5 105 51.5 100 51.5 C95 51.5 90 52.5 85.5 58 Z"
          fill={color}
          opacity={0.9}
        />
      );
    case "short":
      return <path d={`${cap} M100 52.8 Q106 51 113 56 L114 54 Q108 48 100 49 Z`} fill={color} />;
    case "bun":
      return (
        <g fill={color}>
          <circle cx="100" cy="42" r="6.5" />
          <path d={cap} />
        </g>
      );
    case "curly":
      return (
        <g fill={color}>
          <circle cx="88" cy="52" r="6" />
          <circle cx="94" cy="47.5" r="6" />
          <circle cx="100.5" cy="46" r="6" />
          <circle cx="107" cy="47.5" r="6" />
          <circle cx="112.5" cy="52.5" r="6" />
        </g>
      );
    case "long":
    case "bob":
    default:
      return <path d={`${cap} M88 56 Q95 50 104 51 Q98 53 92 58 Z`} fill={color} />;
  }
}

function Prop({ prop, accent }: { prop: DeskProp; accent: string }) {
  switch (prop) {
    case "plant":
      return (
        <g>
          <path d="M152 108 L164 108 L162.5 121 L153.5 121 Z" fill="oklch(0.8 0.03 50)" />
          <ellipse cx="154" cy="101" rx="3.4" ry="7.5" transform="rotate(-24 154 101)" fill="oklch(0.62 0.11 150)" />
          <ellipse cx="162" cy="100" rx="3.4" ry="8" transform="rotate(20 162 100)" fill="oklch(0.56 0.1 155)" />
          <ellipse cx="158" cy="98" rx="3" ry="8.5" fill="oklch(0.66 0.11 148)" />
        </g>
      );
    case "mug":
      return (
        <g>
          <rect x="151" y="111" width="10" height="10" rx="2" fill="oklch(0.97 0.005 85)" stroke="oklch(0.85 0.01 85)" strokeWidth="0.8" />
          <path d="M161 113.5 q4 0 4 3 q0 3 -4 3" fill="none" stroke="oklch(0.85 0.01 85)" strokeWidth="1.4" />
          <rect x="151" y="114" width="10" height="2" fill={accent} opacity="0.7" />
        </g>
      );
    case "books":
      return (
        <g>
          <rect x="146" y="115.5" width="22" height="5" rx="1" fill="oklch(0.62 0.07 250)" />
          <rect x="148" y="110.5" width="19" height="5" rx="1" fill="oklch(0.74 0.08 75)" />
          <rect x="147" y="105.5" width="17" height="5" rx="1" fill="oklch(0.6 0.06 160)" />
        </g>
      );
    case "notebook":
      return (
        <g>
          <path d="M30 124.5 L50 124.5 L53 121 L33 121 Z" fill="oklch(0.97 0.004 85)" stroke="oklch(0.84 0.01 85)" strokeWidth="0.7" />
          <path d="M36 123.2 L47 123.2 M37.5 122 L48 122" stroke="oklch(0.75 0.02 250)" strokeWidth="0.6" />
          <rect x="149" y="110" width="3" height="11" rx="1.5" fill={accent} opacity="0.75" />
        </g>
      );
    case "calculator":
      return (
        <g>
          <rect x="149" y="109" width="13" height="12" rx="2" fill="oklch(0.38 0.01 270)" />
          <rect x="151" y="111" width="9" height="2.6" rx="0.6" fill="oklch(0.8 0.08 150)" />
          {[0, 1, 2].map((r) =>
            [0, 1, 2].map((c) => (
              <rect key={`${r}${c}`} x={151 + c * 3.2} y={114.8 + r * 2.1} width="2.2" height="1.4" rx="0.4" fill="oklch(0.75 0.005 270)" />
            )),
          )}
        </g>
      );
    case "box":
      return (
        <g>
          <path d="M146 107 L166 107 L166 121 L146 121 Z" fill="oklch(0.78 0.06 70)" />
          <path d="M146 107 L150 103 L170 103 L166 107 Z" fill="oklch(0.84 0.06 72)" />
          <path d="M166 107 L170 103 L170 117 L166 121 Z" fill="oklch(0.7 0.06 68)" />
          <rect x="154.5" y="107" width="3" height="14" fill="oklch(0.9 0.03 80)" opacity="0.8" />
        </g>
      );
  }
}

export function AgentFigure({
  appearance,
  working,
  dimmed = false,
  className,
  id,
}: {
  appearance: AgentAppearance;
  working: boolean;
  dimmed?: boolean;
  className?: string;
  id: string;
}) {
  const { skin, hair, hairStyle, shirt, accent, prop } = appearance;
  const glowId = `glow-${id}`;
  return (
    <svg
      viewBox="10 36 180 112"
      className={cn("block w-full", working && "office-working", dimmed && "opacity-55 saturate-50", className)}
      role="img"
      aria-hidden
    >
      <defs>
        <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={accent} stopOpacity="0.32" />
          <stop offset="100%" stopColor={accent} stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* floor shadow */}
      <ellipse cx="100" cy="144" rx="88" ry="4.5" fill="oklch(0.3 0.02 70)" opacity="0.08" />

      {/* chair */}
      <rect x="69" y="50" width="62" height="64" rx="15" fill={CHAIR} />

      {/* character */}
      <HairBack style={hairStyle} color={hair} />
      <path d="M68 116 C68 96 80 86 100 86 C120 86 132 96 132 116 Z" fill={shirt} />
      <path d="M93 86 Q100 92 107 86" fill="none" stroke="oklch(1 0 0 / 0.25)" strokeWidth="1.2" />
      <rect x="94.5" y="74" width="11" height="13" rx="4" fill={skin} />
      <rect x="94.5" y="80" width="11" height="4" fill="oklch(0 0 0 / 0.08)" />
      <g className="office-head" style={{ transformOrigin: "100px 78px" }}>
        <circle cx="85.2" cy="63" r="3.1" fill={skin} />
        <circle cx="114.8" cy="63" r="3.1" fill={skin} />
        <ellipse cx="100" cy="61.5" rx="15" ry="16.5" fill={skin} />
        <HairFront style={hairStyle} color={hair} />
        <g className="office-eyes">
          <ellipse cx="94.6" cy="65" rx="1.5" ry="1.7" fill="oklch(0.25 0.02 40)" />
          <ellipse cx="105.4" cy="65" rx="1.5" ry="1.7" fill="oklch(0.25 0.02 40)" />
        </g>
        <circle cx="91" cy="69.5" r="2.4" fill="oklch(0.7 0.12 25)" opacity="0.14" />
        <circle cx="109" cy="69.5" r="2.4" fill="oklch(0.7 0.12 25)" opacity="0.14" />
        <path d="M97.4 71.6 Q100 73 102.6 71.6" fill="none" stroke="oklch(0.35 0.04 30)" strokeWidth="0.9" strokeLinecap="round" opacity="0.55" />
      </g>

      {/* arms reaching to the keyboard */}
      <path d="M76 100 Q74 114 84 124" fill="none" stroke={shirt} strokeWidth="9" strokeLinecap="round" />
      <path d="M124 100 Q126 114 116 124" fill="none" stroke={shirt} strokeWidth="9" strokeLinecap="round" />
      <path d="M76 100 Q74 114 84 124" fill="none" stroke="oklch(0 0 0 / 0.06)" strokeWidth="9" strokeLinecap="round" />
      <path d="M124 100 Q126 114 116 124" fill="none" stroke="oklch(0 0 0 / 0.06)" strokeWidth="9" strokeLinecap="round" />

      {/* light from the screen falling on the face */}
      {working && <ellipse className="office-glow" cx="100" cy="96" rx="24" ry="17" fill={`url(#${glowId})`} />}

      {/* desk */}
      <path d="M12 129 L188 129 L179 120 L21 120 Z" fill={DESK_TOP} />
      <rect x="12" y="129" width="176" height="5.5" rx="1" fill={DESK_EDGE} />
      <rect x="20" y="134.5" width="3.5" height="10" rx="1" fill={DESK_LEG} />
      <rect x="176.5" y="134.5" width="3.5" height="10" rx="1" fill={DESK_LEG} />

      {/* hands (drawn over the desk edge so typing is visible) */}
      <circle className="office-hand-l" cx="85" cy="124.5" r="3.6" fill={skin} />
      <circle className="office-hand-r" cx="115" cy="124.5" r="3.6" fill={skin} />

      {/* laptop: we see the back of the lid */}
      <path d="M76 125.5 L124 125.5 L127.5 128.5 L72.5 128.5 Z" fill={LAPTOP_EDGE} />
      {working && <rect x="81" y="100.6" width="38" height="1.6" rx="0.8" fill={accent} opacity="0.85" />}
      <rect x="79.5" y="101.5" width="41" height="24.5" rx="2.6" fill={LAPTOP} stroke={LAPTOP_EDGE} strokeWidth="0.8" />
      <circle
        cx="100"
        cy="113.6"
        r="2.5"
        fill={working ? accent : "oklch(0.76 0.008 260)"}
        className={working ? "office-glow" : undefined}
      />

      <Prop prop={prop} accent={accent} />
    </svg>
  );
}

/** Head-and-shoulders portrait used in lists and headers. */
export function AgentAvatar({ appearance, className }: { appearance: AgentAppearance; className?: string }) {
  const { skin, hair, hairStyle, shirt } = appearance;
  return (
    <svg viewBox="70 36 60 60" className={cn("shrink-0 rounded-full bg-[oklch(0.95_0.01_80)]", className)} aria-hidden>
      <HairBack style={hairStyle} color={hair} />
      <path d="M68 116 C68 96 80 86 100 86 C120 86 132 96 132 116 Z" fill={shirt} />
      <rect x="94.5" y="74" width="11" height="13" rx="4" fill={skin} />
      <circle cx="85.2" cy="63" r="3.1" fill={skin} />
      <circle cx="114.8" cy="63" r="3.1" fill={skin} />
      <ellipse cx="100" cy="61.5" rx="15" ry="16.5" fill={skin} />
      <HairFront style={hairStyle} color={hair} />
      <ellipse cx="94.6" cy="64" rx="1.5" ry="1.7" fill="oklch(0.25 0.02 40)" />
      <ellipse cx="105.4" cy="64" rx="1.5" ry="1.7" fill="oklch(0.25 0.02 40)" />
      <path d="M97 70.8 Q100 72.8 103 70.8" fill="none" stroke="oklch(0.35 0.04 30)" strokeWidth="0.9" strokeLinecap="round" opacity="0.6" />
    </svg>
  );
}
