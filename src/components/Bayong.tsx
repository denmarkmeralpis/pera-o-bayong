import { useId, type CSSProperties } from 'react';

export interface BayongProps {
  number?: number;
  /** Rendered width in px (height is width × 1.2). */
  width?: number;
  open?: boolean;
  /** Golden light leaking from inside. */
  glow?: boolean;
  /** Variation of the dyed band colors so bayongs look hand-made. */
  variant?: number;
  showNumber?: boolean;
  className?: string;
  style?: CSSProperties;
}

const BANDS: [string, string, string][][] = [
  [
    ['#e04a5c', '#b3152b', '#6d0a17'],
    ['#2bb673', '#0d6e44', '#04281a'],
  ],
  [
    ['#2bb673', '#0d6e44', '#04281a'],
    ['#e04a5c', '#b3152b', '#6d0a17'],
  ],
  [
    ['#9b6cd8', '#5b2c99', '#2a0f4d'],
    ['#e04a5c', '#b3152b', '#6d0a17'],
  ],
  [
    ['#e04a5c', '#b3152b', '#6d0a17'],
    ['#f2c14e', '#c98a0e', '#6b4505'],
  ],
];

/** One woven pattern tile (basket weave) in three shades. */
function Weave({ id, light, mid, dark, size = 14, rotate = 45 }: { id: string; light: string; mid: string; dark: string; size?: number; rotate?: number }) {
  const h = size / 2;
  return (
    <pattern id={id} width={size} height={size} patternUnits="userSpaceOnUse" patternTransform={`rotate(${rotate})`}>
      <rect width={size} height={size} fill={dark} />
      {/* vertical strips (over) */}
      <rect x={0.6} y={0} width={h - 1.2} height={h} rx={1.2} fill={light} />
      <rect x={h + 0.6} y={h} width={h - 1.2} height={h} rx={1.2} fill={light} />
      {/* horizontal strips (over) */}
      <rect x={h} y={0.6} width={h} height={h - 1.2} rx={1.2} fill={mid} />
      <rect x={0} y={h + 0.6} width={h} height={h - 1.2} rx={1.2} fill={mid} />
      {/* fibre highlights */}
      <line x1={h / 2} y1={0.5} x2={h / 2} y2={h - 0.5} stroke="#fff" strokeOpacity={0.22} strokeWidth={0.7} />
      <line x1={h + h / 2} y1={h + 0.5} x2={h + h / 2} y2={size - 0.5} stroke="#fff" strokeOpacity={0.22} strokeWidth={0.7} />
      <line x1={h + 0.5} y1={h / 2} x2={size - 0.5} y2={h / 2} stroke="#000" strokeOpacity={0.12} strokeWidth={0.7} />
      <line x1={0.5} y1={h + h / 2} x2={h - 0.5} y2={h + h / 2} stroke="#000" strokeOpacity={0.12} strokeWidth={0.7} />
    </pattern>
  );
}

/**
 * An original illustration of a Filipino "bayong" — a bag hand-woven from
 * buri / pandan leaves — with rattan handles, dyed bands and a numbered tag.
 */
export default function Bayong({
  number,
  width = 300,
  open = false,
  glow = false,
  variant = 0,
  showNumber = true,
  className,
  style,
}: BayongProps) {
  const uid = useId().replace(/:/g, '');
  const id = (k: string) => `${k}-${uid}`;
  const [band1, band2] = BANDS[variant % BANDS.length];
  const height = width * 1.2;
  const label = number !== undefined ? String(number) : '';
  const fontSize = label.length > 1 ? 58 : 70;

  const body = 'M48 118 L252 118 Q258 118 259 126 L276 318 Q278 340 256 342 L44 342 Q22 340 24 318 L41 126 Q42 118 48 118 Z';

  return (
    <svg
      viewBox="0 0 300 360"
      width={width}
      height={height}
      className={className}
      style={{ overflow: 'visible', ...style }}
      aria-label={number ? `Bayong ${number}` : 'Bayong'}
    >
      <defs>
        <Weave id={id('straw')} light="#f1d8a0" mid="#d9b26a" dark="#8a6326" />
        <Weave id={id('strawDark')} light="#caa35e" mid="#ad8340" dark="#5e3f14" rotate={0} size={10} />
        <Weave id={id('band1')} light={band1[0]} mid={band1[1]} dark={band1[2]} />
        <Weave id={id('band2')} light={band2[0]} mid={band2[1]} dark={band2[2]} />
        <linearGradient id={id('round')} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#2a1400" stopOpacity="0.55" />
          <stop offset="0.18" stopColor="#2a1400" stopOpacity="0.1" />
          <stop offset="0.45" stopColor="#fff3cf" stopOpacity="0.16" />
          <stop offset="0.8" stopColor="#2a1400" stopOpacity="0.12" />
          <stop offset="1" stopColor="#2a1400" stopOpacity="0.6" />
        </linearGradient>
        <linearGradient id={id('depth')} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0.28" />
          <stop offset="0.12" stopColor="#000" stopOpacity="0" />
          <stop offset="0.75" stopColor="#000" stopOpacity="0.05" />
          <stop offset="1" stopColor="#000" stopOpacity="0.45" />
        </linearGradient>
        <linearGradient id={id('rattan')} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#c98b4a" />
          <stop offset="0.5" stopColor="#8a5223" />
          <stop offset="1" stopColor="#5a3010" />
        </linearGradient>
        <radialGradient id={id('badge')} cx="0.4" cy="0.35" r="0.75">
          <stop offset="0" stopColor="#e8384f" />
          <stop offset="0.6" stopColor="#a50f24" />
          <stop offset="1" stopColor="#5c0612" />
        </radialGradient>
        <linearGradient id={id('goldRing')} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#fff3c4" />
          <stop offset="0.35" stopColor="#f5c542" />
          <stop offset="0.6" stopColor="#a87308" />
          <stop offset="1" stopColor="#ffe27a" />
        </linearGradient>
        <radialGradient id={id('mouth')} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={glow || open ? '#fffbe6' : '#3b2206'} />
          <stop offset="0.6" stopColor={glow || open ? '#ffd65a' : '#2a1604'} />
          <stop offset="1" stopColor={glow || open ? '#e0a91b' : '#1a0d02'} />
        </radialGradient>
        <radialGradient id={id('halo')} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff6cf" stopOpacity="0.95" />
          <stop offset="0.35" stopColor="#ffd65a" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ffb300" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('shadow')} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#000" stopOpacity="0.55" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <clipPath id={id('bodyClip')}>
          <path d={body} />
        </clipPath>
      </defs>

      {/* floor shadow */}
      <ellipse cx="150" cy="346" rx="150" ry="20" fill={`url(#${id('shadow')})`} />

      {/* light rays from inside */}
      {(glow || open) && (
        <g style={{ mixBlendMode: 'screen' }}>
          <ellipse cx="150" cy="112" rx={open ? 190 : 150} ry={open ? 150 : 90} fill={`url(#${id('halo')})`} />
          {Array.from({ length: 9 }).map((_, i) => {
            const a = -80 + i * 20;
            return (
              <path
                key={i}
                d="M150 116 L138 -120 L162 -120 Z"
                fill="#ffe9a3"
                opacity={open ? 0.32 : 0.2}
                transform={`rotate(${a * 0.55} 150 116)`}
              />
            );
          })}
        </g>
      )}

      {/* back handle */}
      <g transform={open ? 'rotate(-14 150 122)' : undefined}>
        <path d="M92 124 C92 40 208 40 208 124" fill="none" stroke="#4a2808" strokeWidth="15" strokeLinecap="round" />
        <path d="M92 124 C92 40 208 40 208 124" fill="none" stroke="#6b3c12" strokeWidth="11" strokeLinecap="round" />
      </g>

      {/* mouth of the bag */}
      <ellipse cx="150" cy="120" rx="104" ry={open ? 16 : 9} fill={`url(#${id('mouth')})`} />

      {/* body */}
      <path d={body} fill={`url(#${id('straw')})`} />
      <g clipPath={`url(#${id('bodyClip')})`}>
        <rect x="0" y="178" width="300" height="30" fill={`url(#${id('band1')})`} />
        <rect x="0" y="176" width="300" height="3" fill="#3a1f05" opacity="0.5" />
        <rect x="0" y="207" width="300" height="3" fill="#3a1f05" opacity="0.5" />
        <rect x="0" y="282" width="300" height="20" fill={`url(#${id('band2')})`} />
        <rect x="0" y="280" width="300" height="3" fill="#3a1f05" opacity="0.5" />
        <rect x="0" y="301" width="300" height="3" fill="#3a1f05" opacity="0.5" />
        <rect x="0" y="100" width="300" height="260" fill={`url(#${id('round')})`} />
        <rect x="0" y="100" width="300" height="260" fill={`url(#${id('depth')})`} />
        {(glow || open) && <rect x="0" y="100" width="300" height="80" fill="#ffd65a" opacity="0.18" />}
      </g>
      <path d={body} fill="none" stroke="#5a3a10" strokeWidth="2.5" strokeOpacity="0.8" />

      {/* rolled rim */}
      <rect x="36" y="108" width="228" height="24" rx="11" fill={`url(#${id('strawDark')})`} />
      <rect x="36" y="108" width="228" height="24" rx="11" fill={`url(#${id('depth')})`} opacity="0.6" />
      <rect x="36" y="108" width="228" height="24" rx="11" fill="none" stroke="#4a2c08" strokeWidth="2" />
      <line x1="46" y1="120" x2="254" y2="120" stroke="#fbe7b5" strokeWidth="1.6" strokeDasharray="5 5" opacity="0.7" />

      {/* front handle with woven wrap */}
      <g transform={open ? 'rotate(16 150 122)' : undefined}>
        <path d="M78 128 C78 22 222 22 222 128" fill="none" stroke="#3d1f05" strokeWidth="19" strokeLinecap="round" />
        <path d="M78 128 C78 22 222 22 222 128" fill="none" stroke={`url(#${id('rattan')})`} strokeWidth="15" strokeLinecap="round" />
        <path d="M78 128 C78 22 222 22 222 128" fill="none" stroke="#e8b878" strokeWidth="3" strokeOpacity="0.55" strokeLinecap="round" transform="translate(-2 -3)" />
        <path d="M78 128 C78 22 222 22 222 128" fill="none" stroke="#3d1f05" strokeWidth="15" strokeDasharray="2.5 7" strokeOpacity="0.55" />
        {/* handle lashings */}
        <rect x="68" y="112" width="20" height="22" rx="4" fill="#7a4a18" stroke="#3d1f05" strokeWidth="2" />
        <rect x="212" y="112" width="20" height="22" rx="4" fill="#7a4a18" stroke="#3d1f05" strokeWidth="2" />
      </g>

      {/* holly & ribbon */}
      <g transform="translate(212 104)">
        <path d="M0 10 C10 -8 30 -6 34 6 C24 4 20 14 10 12 C6 18 2 16 0 10 Z" fill="#0d6e44" stroke="#04281a" strokeWidth="1.5" />
        <path d="M0 10 C-10 -6 -28 -2 -30 10 C-20 7 -16 18 -6 14 C-3 20 0 16 0 10 Z" fill="#13915a" stroke="#04281a" strokeWidth="1.5" />
        <circle cx="-3" cy="6" r="6" fill="#d6283f" stroke="#6d0a17" strokeWidth="1.5" />
        <circle cx="7" cy="3" r="5.5" fill="#e8384f" stroke="#6d0a17" strokeWidth="1.5" />
        <circle cx="2" cy="13" r="5" fill="#c8102e" stroke="#6d0a17" strokeWidth="1.5" />
        <circle cx="-5" cy="4" r="1.8" fill="#fff" opacity="0.7" />
      </g>

      {/* number tag */}
      {showNumber && label && (
        <g>
          <circle cx="150" cy="246" r="58" fill="#3a1f05" opacity="0.35" transform="translate(0 4)" />
          <circle cx="150" cy="244" r="58" fill={`url(#${id('goldRing')})`} />
          <circle cx="150" cy="244" r="49" fill={`url(#${id('badge')})`} />
          <circle cx="150" cy="244" r="44" fill="none" stroke="#ffe27a" strokeWidth="1.6" strokeDasharray="3 4" opacity="0.8" />
          <text
            x="150"
            y={244 + fontSize * 0.36}
            textAnchor="middle"
            fontFamily="'Lilita One', 'Montserrat Variable', sans-serif"
            fontSize={fontSize}
            fill="#fff6d6"
            stroke="#5c0612"
            strokeWidth="3"
            paintOrder="stroke"
          >
            {label}
          </text>
          <ellipse cx="132" cy="214" rx="22" ry="9" fill="#fff" opacity="0.18" transform="rotate(-25 132 214)" />
        </g>
      )}
    </svg>
  );
}
