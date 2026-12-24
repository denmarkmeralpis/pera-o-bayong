import { useId, type CSSProperties } from 'react';

/** An original Filipino "parol" — the star-shaped Christmas lantern. */
export default function Parol({
  size = 200,
  hue = 'red',
  className,
  style,
  delay = 0,
}: {
  size?: number;
  hue?: 'red' | 'green' | 'gold';
  className?: string;
  style?: CSSProperties;
  delay?: number;
}) {
  const uid = useId().replace(/:/g, '');
  const id = (k: string) => `${k}-${uid}`;
  const palette = {
    red: ['#ff6b7d', '#d6283f', '#7a0a18'],
    green: ['#5be39a', '#13915a', '#04281a'],
    gold: ['#fff1b0', '#f5c542', '#8a5a05'],
  }[hue];

  const star = (r1: number, r2: number) => {
    const pts: string[] = [];
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? r1 : r2;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      pts.push(`${100 + r * Math.cos(a)},${100 + r * Math.sin(a)}`);
    }
    return pts.join(' ');
  };

  return (
    <div className={`sway ${className ?? ''}`} style={{ width: size, animationDelay: `${delay}s`, ...style }}>
      <svg viewBox="0 -40 200 340" width={size} height={size * 1.7} style={{ overflow: 'visible' }}>
        <defs>
          <radialGradient id={id('core')} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#fffbe8" />
            <stop offset="0.45" stopColor={palette[0]} />
            <stop offset="1" stopColor={palette[1]} />
          </radialGradient>
          <radialGradient id={id('aura')} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor={palette[0]} stopOpacity="0.75" />
            <stop offset="1" stopColor={palette[0]} stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* string */}
        <line x1="100" y1="-40" x2="100" y2="12" stroke="#f5c542" strokeWidth="2" opacity="0.8" />
        {/* aura */}
        <circle cx="100" cy="100" r="140" fill={`url(#${id('aura')})`} className="pulse-soft" style={{ transformOrigin: '100px 100px', animationDelay: `${delay}s` }} />
        {/* outer ring */}
        <circle cx="100" cy="100" r="92" fill="none" stroke="#f5c542" strokeWidth="5" />
        <circle cx="100" cy="100" r="86" fill="none" stroke={palette[0]} strokeWidth="2" strokeDasharray="4 6" />
        {/* tails */}
        {[-26, 0, 26].map((dx, i) => (
          <g key={i}>
            <path
              d={`M${100 + dx * 0.6} 170 C ${100 + dx} 215, ${100 + dx * 1.6} 245, ${100 + dx * 1.2} 290`}
              stroke={i === 1 ? '#f5c542' : palette[1]}
              strokeWidth={i === 1 ? 7 : 6}
              fill="none"
              strokeLinecap="round"
            />
            <circle cx={100 + dx * 1.2} cy={292} r={6} fill="#ffe27a" />
          </g>
        ))}
        {/* star */}
        <polygon points={star(92, 38)} fill={palette[2]} stroke="#f5c542" strokeWidth="5" strokeLinejoin="round" />
        <polygon points={star(80, 34)} fill={`url(#${id('core')})`} />
        <polygon points={star(46, 20)} fill="#fff6d6" opacity="0.65" />
        {/* lattice */}
        {Array.from({ length: 5 }).map((_, i) => {
          const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
          return (
            <line
              key={i}
              x1="100"
              y1="100"
              x2={100 + 80 * Math.cos(a)}
              y2={100 + 80 * Math.sin(a)}
              stroke="#f5c542"
              strokeWidth="2.5"
              opacity="0.8"
            />
          );
        })}
        <circle cx="100" cy="100" r="14" fill="#fffbe8" stroke="#f5c542" strokeWidth="3" />
      </svg>
    </div>
  );
}
