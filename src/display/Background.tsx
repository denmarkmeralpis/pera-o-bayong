import { memo } from 'react';
import ChristmasLights from '../components/ChristmasLights';
import Parol from '../components/Parol';

const WEAVE_PATTERN = `url("data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='60' height='60' viewBox='0 0 60 60'>
    <path d='M30 0 L60 30 L30 60 L0 30 Z' fill='none' stroke='#ffd968' stroke-opacity='0.5' stroke-width='1.2'/>
    <path d='M30 12 L48 30 L30 48 L12 30 Z' fill='none' stroke='#ffd968' stroke-opacity='0.35' stroke-width='1'/>
    <circle cx='30' cy='30' r='2.2' fill='#ffd968' fill-opacity='0.5'/>
  </svg>`,
)}")`;

function Curtain({ side }: { side: 'left' | 'right' }) {
  const flip = side === 'right';
  return (
    <svg
      width="230"
      height="1080"
      viewBox="0 0 230 1080"
      style={{ position: 'absolute', top: 0, [side]: 0, transform: flip ? 'scaleX(-1)' : undefined, pointerEvents: 'none' }}
    >
      <defs>
        <pattern id={`folds-${side}`} width="46" height="1080" patternUnits="userSpaceOnUse">
          <rect width="46" height="1080" fill="url(#foldGrad)" />
        </pattern>
        <linearGradient id="foldGrad" x1="0" x2="1">
          <stop offset="0" stopColor="#021a10" />
          <stop offset="0.3" stopColor="#0a5535" />
          <stop offset="0.5" stopColor="#13915a" />
          <stop offset="0.7" stopColor="#0a5535" />
          <stop offset="1" stopColor="#021a10" />
        </linearGradient>
        <linearGradient id={`curtainShade-${side}`} x1="0" x2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0.1" />
          <stop offset="1" stopColor="#000" stopOpacity="0.55" />
        </linearGradient>
        <linearGradient id="ropeGrad" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#fff1b8" />
          <stop offset="0.5" stopColor="#e0a91b" />
          <stop offset="1" stopColor="#7d5606" />
        </linearGradient>
      </defs>
      <path
        d="M0 0 L190 0 C182 220 120 420 84 560 C120 700 150 900 158 1080 L0 1080 Z"
        fill={`url(#folds-${side})`}
      />
      <path
        d="M0 0 L190 0 C182 220 120 420 84 560 C120 700 150 900 158 1080 L0 1080 Z"
        fill={`url(#curtainShade-${side})`}
      />
      <path d="M190 0 C182 220 120 420 84 560 C120 700 150 900 158 1080" stroke="#e0a91b" strokeWidth="5" fill="none" />
      {/* tie-back rope & tassel */}
      <ellipse cx="62" cy="560" rx="46" ry="16" fill="url(#ropeGrad)" stroke="#5a3a05" strokeWidth="2" />
      <path d="M92 568 C110 600 102 630 96 650" stroke="url(#ropeGrad)" strokeWidth="7" fill="none" />
      <path d="M86 650 L106 650 L112 700 L80 700 Z" fill="url(#ropeGrad)" stroke="#5a3a05" strokeWidth="1.5" />
      <circle cx="96" cy="648" r="9" fill="#ffe27a" stroke="#5a3a05" strokeWidth="1.5" />
    </svg>
  );
}

function Valance() {
  const span = 240;
  let d = 'M0 0 L1920 0 L1920 40';
  for (let x = 1920; x > 0; x -= span) d += ` Q ${x - span / 2} 132 ${x - span} 40`;
  d += ' Z';
  let trim = 'M0 40';
  for (let x = 0; x < 1920; x += span) trim += ` Q ${x + span / 2} 132 ${x + span} 40`;
  return (
    <svg width="1920" height="140" style={{ position: 'absolute', top: 0, left: 0, pointerEvents: 'none' }}>
      <defs>
        <linearGradient id="valanceGrad" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#3a0309" />
          <stop offset="0.6" stopColor="#8f0f20" />
          <stop offset="1" stopColor="#b3152b" />
        </linearGradient>
      </defs>
      <path d={d} fill="url(#valanceGrad)" />
      <path d={trim} stroke="#f5c542" strokeWidth="6" fill="none" />
      <path d={trim} stroke="#fff1b8" strokeWidth="1.5" fill="none" transform="translate(0 -3)" opacity="0.7" />
      {Array.from({ length: 9 }).map((_, i) => (
        <g key={i} transform={`translate(${i * span} 40)`}>
          <circle r="9" fill="#f5c542" stroke="#7d5606" strokeWidth="2" />
          <path d="M-5 8 L5 8 L8 34 L-8 34 Z" fill="#e0a91b" stroke="#7d5606" strokeWidth="1.2" />
        </g>
      ))}
    </svg>
  );
}

export interface BackgroundProps {
  /** 0 = full stage lights, 1 = black-out. */
  dim?: number;
  rays?: boolean;
  beams?: boolean;
  parols?: boolean;
  flash?: boolean;
  tint?: 'red' | 'green';
}

function Background({ dim = 0, rays = false, beams = true, parols = true, flash = false, tint = 'red' }: BackgroundProps) {
  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* back wall */}
      <div
        className="absolute inset-0 transition-[background] duration-1000"
        style={{
          background:
            tint === 'green'
              ? 'radial-gradient(70% 70% at 50% 38%, #11804e 0%, #0a5535 35%, #04281a 75%, #010d07 100%)'
              : 'radial-gradient(70% 70% at 50% 38%, #c01a31 0%, #8f0f20 32%, #4a0610 70%, #1c0104 100%)',
        }}
      />
      <div className="absolute inset-0 opacity-[0.12]" style={{ backgroundImage: WEAVE_PATTERN, backgroundSize: '60px 60px' }} />

      {/* rotating golden rays */}
      <div
        className="absolute transition-opacity duration-1000"
        style={{ left: 960 - 1500, top: 420 - 1500, width: 3000, height: 3000, opacity: rays ? 0.5 : 0 }}
      >
        <div
          className="h-full w-full animate-spin-slower"
          style={{
            background:
              'repeating-conic-gradient(from 0deg, rgba(255,214,90,0.22) 0deg 6deg, rgba(255,214,90,0) 6deg 18deg)',
            maskImage: 'radial-gradient(circle at center, black 0%, black 18%, transparent 52%)',
            WebkitMaskImage: 'radial-gradient(circle at center, black 0%, black 18%, transparent 52%)',
          }}
        />
      </div>

      {/* sweeping spotlight beams */}
      {beams && (
        <div className="absolute inset-0" style={{ mixBlendMode: 'screen' }}>
          {[
            { left: 330, cls: 'beam-sweep-l', delay: '0s' },
            { left: 1590, cls: 'beam-sweep-r', delay: '-3s' },
            { left: 760, cls: 'beam-sweep-r', delay: '-6s' },
            { left: 1160, cls: 'beam-sweep-l', delay: '-2s' },
          ].map((b, i) => (
            <div
              key={i}
              className={`absolute ${b.cls}`}
              style={{
                left: b.left - 260,
                top: -60,
                width: 520,
                height: 1300,
                animationDelay: b.delay,
                background: 'linear-gradient(180deg, rgba(255,244,214,0.38) 0%, rgba(255,230,170,0.14) 45%, rgba(255,230,170,0) 85%)',
                clipPath: 'polygon(46% 0, 54% 0, 100% 100%, 0 100%)',
                filter: 'blur(6px)',
                opacity: i > 1 ? 0.55 : 0.8,
              }}
            />
          ))}
        </div>
      )}

      {/* stage floor glow */}
      <div
        className="absolute"
        style={{
          left: 160,
          right: 160,
          bottom: -220,
          height: 420,
          borderRadius: '50%',
          background: 'radial-gradient(closest-side, rgba(255,214,140,0.28), rgba(255,180,80,0.08) 60%, transparent)',
        }}
      />

      <Curtain side="left" />
      <Curtain side="right" />
      <Valance />
      <ChristmasLights y={40} sag={46} span={240} spacing={48} flash={flash} />

      {parols && (
        <>
          <Parol size={120} hue="gold" className="absolute" style={{ left: 18, top: 120 }} delay={0} />
          <Parol size={90} hue="red" className="absolute" style={{ left: 140, top: 150 }} delay={-1.5} />
          <Parol size={120} hue="gold" className="absolute" style={{ right: 18, top: 120 }} delay={-2.4} />
          <Parol size={90} hue="green" className="absolute" style={{ right: 140, top: 150 }} delay={-0.8} />
        </>
      )}

      {/* vignette */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: 'radial-gradient(85% 85% at 50% 45%, transparent 55%, rgba(0,0,0,0.55) 100%)' }}
      />
      {/* black-out for suspense */}
      <div
        className="pointer-events-none absolute inset-0 bg-black transition-opacity duration-1000"
        style={{ opacity: dim }}
      />
    </div>
  );
}

export default memo(Background);
