import { memo, useMemo } from 'react';

const COLORS = ['#ff3b4f', '#2bff8a', '#ffd23f', '#5cc8ff', '#ff8a2b', '#ffffff'];

/** A sagging string of twinkling Christmas lights across the top of the stage. */
function ChristmasLights({ width = 1920, y = 8, sag = 46, span = 320, spacing = 52, flash = false }: {
  width?: number;
  y?: number;
  sag?: number;
  span?: number;
  spacing?: number;
  flash?: boolean;
}) {
  const { wire, bulbs } = useMemo(() => {
    const segs = Math.ceil(width / span);
    let d = `M0 ${y}`;
    for (let i = 0; i < segs; i++) {
      const x0 = i * span;
      d += ` Q ${x0 + span / 2} ${y + sag * 2} ${x0 + span} ${y}`;
    }
    const pts: { x: number; y: number; angle: number; color: string; delay: number }[] = [];
    let k = 0;
    for (let x = spacing / 2; x < width; x += spacing) {
      const local = (x % span) / span; // 0..1 inside a segment
      // quadratic bezier with control at 2*sag => peak sag = sag
      const yy = y + 2 * sag * 2 * local * (1 - local);
      const slope = 2 * sag * 2 * (1 - 2 * local) / span;
      pts.push({
        x,
        y: yy,
        angle: (Math.atan(slope) * 180) / Math.PI,
        color: COLORS[k % COLORS.length],
        delay: (k % 4) * 0.4 + (k % 3) * 0.13,
      });
      k++;
    }
    return { wire: d, bulbs: pts };
  }, [width, y, sag, span, spacing]);

  return (
    <svg
      width={width}
      height={y + sag * 2 + 60}
      className={flash ? 'lights-flash' : undefined}
      style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none' }}
    >
      <defs>
        {COLORS.map((c, i) => (
          <radialGradient key={c} id={`bulb-glow-${i}`} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor={c} stopOpacity="0.9" />
            <stop offset="1" stopColor={c} stopOpacity="0" />
          </radialGradient>
        ))}
      </defs>
      <path d={wire} stroke="#0b2a17" strokeWidth="4" fill="none" />
      <path d={wire} stroke="#1f5a35" strokeWidth="1.5" fill="none" />
      {bulbs.map((b, i) => {
        const ci = COLORS.indexOf(b.color);
        return (
          <g key={i} transform={`translate(${b.x} ${b.y}) rotate(${b.angle})`}>
            <circle cx="0" cy="22" r="30" fill={`url(#bulb-glow-${ci})`} className="bulb-glow" style={{ animationDelay: `${b.delay}s` }} />
            <rect x="-5" y="0" width="10" height="10" rx="2" fill="#123d24" stroke="#06170d" strokeWidth="1" />
            <ellipse cx="0" cy="21" rx="8" ry="13" fill={b.color} className="bulb-glow" style={{ animationDelay: `${b.delay}s` }} />
            <ellipse cx="0" cy="21" rx="8" ry="13" fill="none" stroke="#000" strokeOpacity="0.25" />
            <ellipse cx="-2.5" cy="16" rx="2.4" ry="4.5" fill="#fff" opacity="0.75" />
          </g>
        );
      })}
    </svg>
  );
}

export default memo(ChristmasLights);
