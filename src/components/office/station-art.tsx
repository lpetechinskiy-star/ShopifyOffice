import type { AgentAppearance, DeskProp } from "@/lib/agents/registry";
import type { AgentActivity } from "@/lib/domain/agent-status";
import { PersonArms, PersonBody, PersonHands } from "@/components/office/person";

/**
 * One workstation in local coordinates (0..260 × 0..210): chair, person,
 * oak desk, an angled monitor, a laptop and a role prop. Motion classes are
 * only effective under `.is-working` (see globals.css).
 */

const OAK_TOP = "oklch(0.43 0.045 62)";
const OAK_EDGE = "oklch(0.56 0.05 66)";
const OAK_FRONT = "oklch(0.31 0.035 56)";
const METAL = "oklch(0.22 0.008 200)";
const CHAIR = "oklch(0.25 0.01 200)";

function Prop({ prop, accent }: { prop: DeskProp; accent: string }) {
  switch (prop) {
    case "magnifier":
      return (
        <g>
          {/* product box under research */}
          <path d="M190 128 L214 128 L214 146 L190 146 Z" fill="oklch(0.86 0.02 90)" />
          <path d="M190 128 L195 123 L219 123 L214 128 Z" fill="oklch(0.93 0.015 90)" />
          <path d="M214 128 L219 123 L219 141 L214 146 Z" fill="oklch(0.74 0.02 90)" />
          <rect x="196" y="133" width="12" height="3" rx="1" fill={accent} opacity="0.85" />
          {/* magnifying glass */}
          <circle cx="222" cy="132" r="8" fill="oklch(0.85 0.04 210 / 0.28)" stroke="oklch(0.78 0.02 80)" strokeWidth="2.4" />
          <path d="M216 138 L206 148" stroke="oklch(0.3 0.03 50)" strokeWidth="3.4" strokeLinecap="round" />
          <path d="M218 128 Q221 126 224 127" stroke="oklch(1 0 0 / 0.55)" strokeWidth="1" fill="none" />
        </g>
      );
    case "chart":
      return (
        <g>
          <path d="M196 146 L206 138 L216 146" fill="none" stroke={METAL} strokeWidth="2" />
          <rect x="188" y="112" width="44" height="30" rx="3" fill="oklch(0.18 0.01 220)" stroke="oklch(0.35 0.01 220)" strokeWidth="1.2" />
          {[8, 15, 11, 21].map((h, i) => (
            <rect key={i} x={194 + i * 9} y={137 - h} width="5.5" height={h} rx="1" fill={accent} opacity={0.55 + i * 0.12} />
          ))}
          <path d="M193 124 L203 119 L212 121 L226 114" fill="none" stroke="oklch(0.95 0.01 90)" strokeWidth="1" opacity="0.7" />
        </g>
      );
    case "parcels":
      return (
        <g>
          <path d="M186 130 L216 130 L216 147 L186 147 Z" fill="oklch(0.62 0.07 65)" />
          <path d="M186 130 L192 125 L222 125 L216 130 Z" fill="oklch(0.7 0.07 68)" />
          <path d="M216 130 L222 125 L222 142 L216 147 Z" fill="oklch(0.52 0.06 62)" />
          <path d="M199 125.5 L205 125.5 L199 130 L199 147 L205 147 L205 130 Z" fill="oklch(0.8 0.04 80)" opacity="0.65" />
          <path d="M194 116 L214 116 L214 129 L194 129 Z" fill="oklch(0.66 0.07 66)" />
          <path d="M194 116 L198 112.5 L218 112.5 L214 116 Z" fill="oklch(0.74 0.07 70)" />
          <path d="M214 116 L218 112.5 L218 125.5 L214 129 Z" fill="oklch(0.55 0.06 63)" />
          <rect x="197" y="119" width="9" height="5" rx="0.8" fill="oklch(0.95 0.005 90)" />
          <rect x="198.3" y="120.4" width="6.4" height="0.8" fill="oklch(0.3 0.01 90)" />
          <rect x="198.3" y="122" width="4" height="0.8" fill={accent} />
        </g>
      );
    case "phone-rig":
      return (
        <g>
          <path d="M208 147 L212 128 L216 147 M212 128 L212 147" fill="none" stroke={METAL} strokeWidth="1.6" />
          <circle cx="212" cy="116" r="15" fill="none" stroke="oklch(0.96 0.03 85)" strokeWidth="3.4" className="office-glow" opacity="0.9" />
          <circle cx="212" cy="116" r="17" fill="none" stroke="oklch(0.96 0.03 85 / 0.18)" strokeWidth="3" />
          <rect x="206.5" y="105" width="11" height="20" rx="2.4" fill="oklch(0.16 0.01 250)" stroke="oklch(0.35 0.01 250)" strokeWidth="0.8" />
          <rect x="208" y="107" width="8" height="16" rx="1.4" fill={accent} opacity="0.65" />
        </g>
      );
    case "calculator":
      return (
        <g>
          <path d="M190 146 L208 146 L211 131 L193 131 Z" fill="oklch(0.24 0.01 220)" />
          <rect x="195" y="133" width="13" height="3.2" rx="0.6" fill={accent} opacity="0.85" />
          {[0, 1, 2].map((r) =>
            [0, 1, 2, 3].map((c) => (
              <rect key={`${r}${c}`} x={194 + c * 3.6 - r * 0.6} y={138 + r * 2.6} width="2.4" height="1.6" rx="0.4" fill="oklch(0.7 0.005 220)" />
            )),
          )}
          {[0, 1, 2, 3].map((i) => (
            <ellipse key={i} cx="224" cy={145 - i * 3} rx="7" ry="2.4" fill={i % 2 ? "oklch(0.8 0.12 85)" : "oklch(0.72 0.12 80)"} stroke="oklch(0.55 0.1 75)" strokeWidth="0.5" />
          ))}
        </g>
      );
    case "shop-bag":
      return (
        <g>
          <path d="M197 123 Q197 112 206 112 Q215 112 215 123" fill="none" stroke="oklch(0.92 0.01 90)" strokeWidth="1.8" />
          <path d="M191 123 L221 123 L224 147 L188 147 Z" fill={accent} />
          <path d="M221 123 L227 120 L229 143 L224 147 Z" fill={accent} opacity="0.7" />
          <path d="M191 123 L221 123 L222 128 L190 128 Z" fill="oklch(0 0 0 / 0.12)" />
          <rect x="199" y="132" width="14" height="8" rx="1.6" fill="oklch(0.98 0.005 90 / 0.85)" />
        </g>
      );
  }
}

export function StationArt({
  id,
  appearance,
  activity,
  highlighted,
}: {
  id: string;
  appearance: AgentAppearance;
  activity: AgentActivity;
  highlighted: boolean;
}) {
  const working = activity === "working";
  const off = activity === "disabled";
  const { accent, skin } = appearance;
  const glow = `st-glow-${id}`;
  const spill = `st-spill-${id}`;
  const screenClip = `st-screen-${id}`;
  const screenFill = off ? "oklch(0.12 0.005 220)" : working ? `color-mix(in oklch, ${accent} 26%, oklch(0.16 0.02 220))` : "oklch(0.17 0.012 220)";

  return (
    <g className={working ? "is-working" : undefined} opacity={off ? 0.55 : 1}>
      <defs>
        <radialGradient id={glow} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={accent} stopOpacity="0.55" />
          <stop offset="100%" stopColor={accent} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={spill} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={accent} stopOpacity="0.32" />
          <stop offset="100%" stopColor={accent} stopOpacity="0" />
        </radialGradient>
        <clipPath id={screenClip}>
          <path d="M30 95 L76 103 L76 135 L30 129 Z" />
        </clipPath>
      </defs>

      {/* floor: contact shadow + hover / activity glow */}
      <ellipse cx="130" cy="203" rx="124" ry="9" fill="oklch(0 0 0 / 0.45)" />
      <ellipse
        cx="130"
        cy="200"
        rx="150"
        ry="22"
        fill={`url(#${glow})`}
        style={{ opacity: highlighted ? 1 : working ? 0.45 : 0, transition: "opacity 300ms ease" }}
      />

      {/* chair back */}
      <rect x="100" y="84" width="60" height="70" rx="13" fill={CHAIR} />
      <rect x="104" y="87" width="52" height="4" rx="2" fill="oklch(1 0 0 / 0.06)" />

      <PersonBody appearance={appearance} />

      {/* light from the screens on face and chest */}
      {working && <ellipse className="office-glow" cx="130" cy="112" rx="34" ry="26" fill={`url(#${spill})`} />}

      {/* desk */}
      <path d="M24 137 L236 137 L250 151 L10 151 Z" fill={OAK_TOP} />
      <path d="M10 151 L250 151" stroke={OAK_EDGE} strokeWidth="1.2" />
      <rect x="10" y="151" width="240" height="9" fill={OAK_FRONT} />
      <rect x="16" y="160" width="7" height="40" rx="1.5" fill={METAL} />
      <rect x="237" y="160" width="7" height="40" rx="1.5" fill={METAL} />
      <rect x="30" y="160" width="200" height="22" fill="oklch(0.2 0.012 60)" opacity="0.85" />
      {working && <ellipse className="office-glow" cx="60" cy="144" rx="44" ry="7" fill={`url(#${spill})`} />}

      <PersonArms appearance={appearance} />
      <PersonHands skin={skin} />

      {/* angled monitor on the left */}
      <ellipse cx="54" cy="146" rx="13" ry="2.6" fill={METAL} />
      <rect x="51.5" y="128" width="5" height="18" fill={METAL} />
      <path d="M27 92 L79 101 L79 138 L27 132 Z" fill="oklch(0.14 0.008 220)" />
      <path d="M30 95 L76 103 L76 135 L30 129 Z" fill={screenFill} />
      {!off && (
        <g clipPath={`url(#${screenClip})`}>
          <g className="office-lines" opacity={working ? 0.9 : 0.3}>
            {Array.from({ length: 8 }, (_, i) => (
              <rect
                key={i}
                x={34}
                y={100 + i * 6}
                width={[30, 22, 36, 18, 28, 33, 20, 26][i]}
                height="1.8"
                rx="0.9"
                transform={`skewY(9.5) translate(0 ${-6 - i * 0.4})`}
                fill={i % 3 === 0 ? accent : "oklch(0.92 0.01 150)"}
                opacity={i % 3 === 0 ? 0.95 : 0.4}
              />
            ))}
          </g>
        </g>
      )}
      <path d="M30 95 L50 98.5 L42 129.9 L30 129 Z" fill="oklch(1 0 0 / 0.04)" />

      {/* laptop: we see the back of the lid */}
      <path d="M108 147 L152 147 L155 150 L105 150 Z" fill="oklch(0.6 0.008 220)" />
      <rect x="110" y="120" width="40" height="27" rx="2.4" fill="oklch(0.7 0.008 220)" />
      <rect x="110" y="120" width="40" height="27" rx="2.4" fill="none" stroke="oklch(0.78 0.006 220)" strokeWidth="0.6" />
      <circle cx="130" cy="133" r="2.6" fill={working ? accent : "oklch(0.58 0.006 220)"} className={working ? "office-glow" : undefined} />
      {working && <rect x="111" y="118.6" width="38" height="1.4" rx="0.7" fill={accent} opacity="0.9" />}

      <Prop prop={appearance.prop} accent={accent} />
    </g>
  );
}
