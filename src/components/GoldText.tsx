import type { CSSProperties, ReactNode } from 'react';

/**
 * Big 3D gold game-show lettering: a dark extruded layer underneath and a
 * shimmering gold gradient on top.
 */
export default function GoldText({
  children,
  size,
  depth = 8,
  animated = true,
  className = '',
  style,
  extrude = '#5a0812',
  outline = '#2a0206',
}: {
  children: ReactNode;
  size: number;
  depth?: number;
  animated?: boolean;
  className?: string;
  style?: CSSProperties;
  extrude?: string;
  outline?: string;
}) {
  const shadow = Array.from({ length: depth }, (_, i) => `0 ${i + 1}px 0 ${extrude}`).join(', ');
  return (
    <span
      className={`font-display relative inline-block leading-none ${className}`}
      style={{ fontSize: size, ...style }}
    >
      <span
        aria-hidden
        className="absolute inset-0"
        style={{
          color: extrude,
          WebkitTextStroke: `${Math.max(2, size / 28)}px ${outline}`,
          textShadow: `${shadow}, 0 ${depth + 6}px ${depth * 2}px rgba(0,0,0,0.55)`,
        }}
      >
        {children}
      </span>
      <span className={`relative ${animated ? 'gold-fill-anim' : 'gold-fill'}`}>{children}</span>
    </span>
  );
}
