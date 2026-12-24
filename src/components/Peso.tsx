import { Fragment, useId, type CSSProperties } from 'react';

/**
 * A heavy peso sign drawn as SVG: the display font has no ₱ glyph, and a
 * thin fallback glyph looks wrong next to big game-show numbers.
 */
export function PesoSign({ gold = false, style }: { gold?: boolean; style?: CSSProperties }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg
      viewBox="0 0 70 80"
      aria-label="₱"
      width="0.63em"
      height="0.72em"
      style={{
        display: 'inline-block',
        height: '0.72em',
        width: '0.63em',
        verticalAlign: 'baseline',
        marginRight: '0.05em',
        overflow: 'visible',
        flexShrink: 0,
        ...style,
      }}
    >
      {gold && (
        <defs>
          <linearGradient id={`pg-${id}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#fff7d1" />
            <stop offset="0.3" stopColor="#ffe27a" />
            <stop offset="0.55" stopColor="#f5c542" />
            <stop offset="0.8" stopColor="#c98a0e" />
            <stop offset="1" stopColor="#ffe9a3" />
          </linearGradient>
        </defs>
      )}
      <g fill={gold ? `url(#pg-${id})` : 'currentColor'}>
        <path
          fillRule="evenodd"
          d="M10 0 H38 C57 0 68 11 68 26 C68 41 57 52 38 52 H29 V80 H10 Z M29 16 V36 H37 C44 36 48 32 48 26 C48 20 44 16 37 16 Z"
        />
        <rect x="0" y="11" width="70" height="8" rx="2" />
        <rect x="0" y="26" width="70" height="8" rx="2" />
      </g>
    </svg>
  );
}

/** A peso amount, e.g. ₱1,000, with the drawn peso sign. */
export function Amount({
  value,
  gold = false,
  prefix = '',
  signStyle,
}: {
  value: number | null | undefined;
  gold?: boolean;
  prefix?: string;
  signStyle?: CSSProperties;
}) {
  if (value === null || value === undefined || Number.isNaN(value)) return <>₱—</>;
  return (
    <span style={{ whiteSpace: 'nowrap' }}>
      {prefix}
      <PesoSign gold={gold} style={signStyle} />
      {Math.round(value).toLocaleString('en-US')}
    </span>
  );
}

/** Renders a string that may contain ₱, swapping in the drawn peso sign. */
export function PesoText({ text, gold = false }: { text: string; gold?: boolean }) {
  const parts = text.split('₱');
  return (
    <>
      {parts.map((p, i) => {
        if (i === 0) return <Fragment key={i}>{p}</Fragment>;
        // keep the sign glued to the number that follows it
        const m = /^([\d,.]+)(.*)$/s.exec(p);
        return (
          <Fragment key={i}>
            <span style={{ whiteSpace: 'nowrap' }}>
              <PesoSign gold={gold} />
              {m ? m[1] : ''}
            </span>
            {m ? m[2] : p}
          </Fragment>
        );
      })}
    </>
  );
}
