import type { Accessory, AgentAppearance, HairStyle, Outfit } from "@/lib/agents/registry";
import { cn } from "@/lib/utils";

/**
 * Hand-drawn SVG people for the AI Office. Each agent differs in face,
 * hair, outfit and accessory so they read as six individuals, not one
 * template with recoloured shirts.
 *
 * Coordinates: head centre (130, 74); shoulders around y = 104. The station
 * draws the desk over the lower torso.
 */

const EYE = "oklch(0.22 0.02 40)";

function HairBack({ style, color }: { style: HairStyle; color: string }) {
  switch (style) {
    case "bob":
      return <path d="M113 70 Q111 96 119 99 L141 99 Q149 96 147 70 Z" fill={color} />;
    case "long":
      return <path d="M113 70 Q109 104 115 116 L145 116 Q151 104 147 70 Z" fill={color} />;
    case "curly":
      return (
        <g fill={color}>
          <circle cx="114.5" cy="78" r="6" />
          <circle cx="145.5" cy="78" r="6" />
        </g>
      );
    default:
      return null;
  }
}

function HairFront({ style, color }: { style: HairStyle; color: string }) {
  const cap = "M114.6 73 C114 60 121 56 130 56 C139 56 146 60 145.4 73 C141 66 136 64.2 130 64.2 C124 64.2 119 66 114.6 73 Z";
  switch (style) {
    case "buzz":
      return <path d="M115.6 70 C116 60 122 57.5 130 57.5 C138 57.5 144 60 144.4 70 C140 64.5 135 63.4 130 63.4 C125 63.4 120 64.5 115.6 70 Z" fill={color} opacity={0.92} />;
    case "short":
      return <path d={`${cap} M130 64.2 Q137 62 144 68 L145 65 Q138 59 129 60 Z`} fill={color} />;
    case "bun":
      return (
        <g fill={color}>
          <circle cx="130" cy="53" r="6.8" />
          <path d={cap} />
          <path d="M116 70 Q121 63 129 63.5 L127 66 Q121 67 116 72 Z" />
        </g>
      );
    case "curly":
      return (
        <g fill={color}>
          <circle cx="118" cy="64" r="6.2" />
          <circle cx="124" cy="59" r="6.2" />
          <circle cx="130.5" cy="57.5" r="6.2" />
          <circle cx="137" cy="59" r="6.2" />
          <circle cx="142.5" cy="64.5" r="6.2" />
        </g>
      );
    case "long":
      return <path d={`${cap} M118 68 Q126 61 136 62.5 Q128 64 121 71 Z`} fill={color} />;
    case "bob":
    default:
      return <path d={`${cap} M117 70 Q123 61.5 133 62.5 Q126 65 120 73 Z`} fill={color} />;
  }
}

function Torso({ outfit, shirt, trim, skin }: { outfit: Outfit; shirt: string; trim: string; skin: string }) {
  const body = "M97 156 C97 121 108 104 130 104 C152 104 163 121 163 156 Z";
  const shade = "oklch(0 0 0 / 0.16)";
  switch (outfit) {
    case "blazer":
      return (
        <g>
          <path d={body} fill={shirt} />
          <path d="M122 104 L130 128 L138 104 Z" fill={trim} />
          <path d="M121 104 L130 130 L124 114 Z M139 104 L130 130 L136 114 Z" fill={shade} />
          <path d="M130 130 L130 156" stroke={shade} strokeWidth="1" />
        </g>
      );
    case "shirt":
      return (
        <g>
          <path d={body} fill={shirt} />
          <path d="M123 103 L130 112 L137 103 L134 101 L130 106 L126 101 Z" fill={trim} />
          <path d="M130 112 L130 156" stroke={shade} strokeWidth="0.9" />
          {[120, 129, 138].map((y) => (
            <circle key={y} cx="131.6" cy={y} r="0.9" fill={trim} opacity="0.8" />
          ))}
        </g>
      );
    case "hoodie":
      return (
        <g>
          <path d={body} fill={shirt} />
          <path d="M114 108 Q130 124 146 108 Q144 101 130 101 Q116 101 114 108 Z" fill={trim} opacity="0.55" />
          <path d="M126 112 L125 128 M134 112 L135 128" stroke={trim} strokeWidth="1.2" strokeLinecap="round" />
        </g>
      );
    case "turtleneck":
      return (
        <g>
          <path d={body} fill={shirt} />
          <rect x="122" y="94" width="16" height="14" rx="5" fill={shirt} />
          <path d="M122.5 99 H137.5 M122.5 103 H137.5" stroke={shade} strokeWidth="0.8" />
        </g>
      );
    case "vest":
      return (
        <g>
          <path d={body} fill={trim} />
          <path d="M104 116 C106 108 114 104 123 104 L130 126 L137 104 C146 104 154 108 156 116 L158 156 L102 156 Z" fill={shirt} />
          <path d="M128 106 L132 106 L133 124 L130 130 L127 124 Z" fill="oklch(0.38 0.06 25)" />
          {[134, 142].map((y) => (
            <circle key={y} cx="133" cy={y} r="0.9" fill={trim} />
          ))}
        </g>
      );
    case "cardigan":
      return (
        <g>
          <path d={body} fill={shirt} />
          <path d="M122 104 Q130 110 138 104 L134 156 L126 156 Z" fill={trim} />
          {[122, 131, 140].map((y) => (
            <circle key={y} cx="125" cy={y} r="1" fill={trim} />
          ))}
          <path d="M126 104 Q130 108 134 104" fill="none" stroke={skin} strokeWidth="1" opacity="0.6" />
        </g>
      );
  }
}

function AccessoryFront({ accessory, hair, accent }: { accessory: Accessory; hair: string; accent: string }) {
  switch (accessory) {
    case "glasses":
      return (
        <g fill="none" stroke="oklch(0.2 0.01 250)" strokeWidth="1.3">
          <rect x="119.5" y="73" width="8.6" height="6.4" rx="2.4" />
          <rect x="131.9" y="73" width="8.6" height="6.4" rx="2.4" />
          <path d="M128.1 75.6 Q130 74.6 131.9 75.6" />
        </g>
      );
    case "headset":
      return (
        <g>
          <path d="M114 74 C113 57 147 57 146 74" fill="none" stroke="oklch(0.24 0.01 250)" strokeWidth="2.4" />
          <rect x="110.5" y="70" width="6" height="10" rx="2.6" fill="oklch(0.24 0.01 250)" />
          <rect x="143.5" y="70" width="6" height="10" rx="2.6" fill="oklch(0.24 0.01 250)" />
          <path d="M113 80 Q114 88 124 89" fill="none" stroke="oklch(0.24 0.01 250)" strokeWidth="1.4" />
          <circle cx="124.5" cy="89" r="1.6" fill={accent} />
        </g>
      );
    case "beard":
      return <path d="M116.5 78 Q117 92 130 93.5 Q143 92 143.5 78 Q140 86 130 86.5 Q120 86 116.5 78 Z" fill={hair} opacity="0.95" />;
    case "earrings":
      return (
        <g fill="oklch(0.84 0.12 85)">
          <circle cx="115" cy="81.5" r="1.4" />
          <circle cx="145" cy="81.5" r="1.4" />
        </g>
      );
    default:
      return null;
  }
}

/** Head, neck and torso. `hands` are drawn separately by the station (over the desk). */
export function PersonBody({ appearance }: { appearance: AgentAppearance }) {
  const { skin, hair, hairStyle, outfit, shirt, trim, accessory, accent } = appearance;
  const mouth = accessory === "beard" ? "M127.2 84.4 Q130 85.8 132.8 84.4" : "M127.4 83.6 Q130 85.2 132.6 83.6";
  return (
    <g>
      <HairBack style={hairStyle} color={hair} />
      <rect x="124" y="86" width="12" height="20" rx="4.5" fill={skin} />
      <rect x="124" y="94" width="12" height="5" fill="oklch(0 0 0 / 0.12)" />
      <Torso outfit={outfit} shirt={shirt} trim={trim} skin={skin} />
      <g className="office-head">
        <circle cx="115.2" cy="75" r="3.2" fill={skin} />
        <circle cx="144.8" cy="75" r="3.2" fill={skin} />
        <ellipse cx="130" cy="73.5" rx="15" ry="16.5" fill={skin} />
        <HairFront style={hairStyle} color={hair} />
        <g className="office-eyes">
          <ellipse cx="124.6" cy="76.5" rx="1.45" ry="1.7" fill={EYE} />
          <ellipse cx="135.4" cy="76.5" rx="1.45" ry="1.7" fill={EYE} />
        </g>
        <path d="M121.8 72.6 Q124.6 71.4 127.2 72.4 M132.8 72.4 Q135.4 71.4 138.2 72.6" fill="none" stroke={hair} strokeWidth="1" strokeLinecap="round" opacity="0.75" />
        <circle cx="121" cy="81.2" r="2.3" fill="oklch(0.66 0.13 25)" opacity="0.16" />
        <circle cx="139" cy="81.2" r="2.3" fill="oklch(0.66 0.13 25)" opacity="0.16" />
        <path d={mouth} fill="none" stroke="oklch(0.32 0.05 30)" strokeWidth="0.95" strokeLinecap="round" opacity="0.65" />
        <AccessoryFront accessory={accessory} hair={hair} accent={accent} />
      </g>
    </g>
  );
}

/** Arms from the shoulders to the desk; sleeves follow the outfit. */
export function PersonArms({ appearance }: { appearance: AgentAppearance }) {
  const sleeve = appearance.outfit === "vest" ? appearance.trim : appearance.shirt;
  return (
    <g>
      <path d="M104 122 Q99 138 111 147" fill="none" stroke={sleeve} strokeWidth="10" strokeLinecap="round" />
      <path d="M156 122 Q161 138 149 147" fill="none" stroke={sleeve} strokeWidth="10" strokeLinecap="round" />
      <path d="M104 122 Q99 138 111 147 M156 122 Q161 138 149 147" fill="none" stroke="oklch(0 0 0 / 0.14)" strokeWidth="10" strokeLinecap="round" />
    </g>
  );
}

export function PersonHands({ skin }: { skin: string }) {
  return (
    <g>
      <ellipse className="office-hand-a" cx="112" cy="147" rx="4.2" ry="3.4" fill={skin} />
      <ellipse className="office-hand-b" cx="148" cy="147" rx="4.2" ry="3.4" fill={skin} />
    </g>
  );
}

/** Head-and-shoulders portrait for lists and headers. */
export function AgentAvatar({ appearance, className, title }: { appearance: AgentAppearance; className?: string; title?: string }) {
  return (
    <svg
      viewBox="100 52 60 60"
      className={cn("shrink-0 rounded-full", className)}
      style={{ background: `radial-gradient(circle at 50% 35%, color-mix(in oklch, ${appearance.accent} 28%, oklch(0.26 0.01 165)), oklch(0.2 0.008 165))` }}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <PersonBody appearance={appearance} />
    </svg>
  );
}
