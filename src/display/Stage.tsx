import { useLayoutEffect, useState, type ReactNode } from 'react';

export const STAGE_W = 1920;
export const STAGE_H = 1080;

/** A fixed 1920×1080 canvas scaled to fit any TV / projector, letterboxed. */
export default function Stage({ children, className = '' }: { children: ReactNode; className?: string }) {
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const fit = () => setScale(Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  return (
    <div className={`fixed inset-0 flex items-center justify-center overflow-hidden bg-black ${className}`}>
      <div
        className="relative shrink-0 overflow-hidden select-none"
        style={{ width: STAGE_W, height: STAGE_H, transform: `scale(${scale})`, transformOrigin: 'center center' }}
      >
        {children}
      </div>
    </div>
  );
}
