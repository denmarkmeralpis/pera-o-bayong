import { useState, type CSSProperties } from 'react';
import { CATEGORY_META } from '../../shared/constants';
import type { PrizeCategory } from '../../shared/types';

function GiftFallback({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 200 200" width="100%" height="100%">
      <rect x="30" y="80" width="140" height="100" rx="10" fill={color} stroke="#2a0206" strokeWidth="5" />
      <rect x="22" y="58" width="156" height="34" rx="8" fill={color} stroke="#2a0206" strokeWidth="5" />
      <rect x="88" y="58" width="24" height="122" fill="#f5c542" stroke="#2a0206" strokeWidth="4" />
      <path d="M100 58 C70 20 40 40 60 58 Z M100 58 C130 20 160 40 140 58 Z" fill="#f5c542" stroke="#2a0206" strokeWidth="4" />
      <text x="100" y="150" textAnchor="middle" fontSize="44" fontFamily="'Lilita One', sans-serif" fill="#fff">?</text>
    </svg>
  );
}

/** Prize picture with a festive fallback when no image was uploaded. */
export default function PrizeArt({
  image,
  category,
  size,
  className = '',
  style,
}: {
  image: string | null;
  category: PrizeCategory;
  size: number;
  className?: string;
  style?: CSSProperties;
}) {
  const [failed, setFailed] = useState(false);
  const color = CATEGORY_META[category]?.color ?? '#3b82f6';
  return (
    <div className={`relative flex items-center justify-center ${className}`} style={{ width: size, height: size, ...style }}>
      {image && !failed ? (
        <img
          src={image}
          alt=""
          draggable={false}
          onError={() => setFailed(true)}
          className="h-full w-full object-contain"
          style={{ filter: 'drop-shadow(0 12px 24px rgba(0,0,0,0.45))' }}
        />
      ) : (
        <GiftFallback color={color} />
      )}
    </div>
  );
}
