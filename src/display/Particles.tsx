import { memo, useEffect, useRef } from 'react';
import { STAGE_H, STAGE_W } from './Stage';

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  phase: number;
  gold: boolean;
  tw: number;
}

/** Gentle falling snow mixed with twinkling golden particles. */
function Particles({ snow = 110, gold = 45, opacity = 1 }: { snow?: number; gold?: number; opacity?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rand = (a: number, b: number) => a + Math.random() * (b - a);
    const make = (isGold: boolean, anywhere: boolean): Flake => ({
      x: rand(0, STAGE_W),
      y: anywhere ? rand(0, STAGE_H) : rand(-60, -10),
      r: isGold ? rand(1.2, 3.2) : rand(1.5, 4.8),
      vy: isGold ? rand(-0.25, 0.35) : rand(0.5, 1.6),
      vx: rand(-0.3, 0.3),
      phase: rand(0, Math.PI * 2),
      gold: isGold,
      tw: rand(0.02, 0.06),
    });
    const flakes: Flake[] = [
      ...Array.from({ length: snow }, () => make(false, true)),
      ...Array.from({ length: gold }, () => make(true, true)),
    ];

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(3, (now - last) / 16.67);
      last = now;
      ctx.clearRect(0, 0, STAGE_W, STAGE_H);
      for (const f of flakes) {
        f.phase += f.tw * dt;
        f.y += f.vy * dt;
        f.x += (f.vx + Math.sin(f.phase) * 0.35) * dt;
        if (f.y > STAGE_H + 10 || f.y < -80 || f.x < -20 || f.x > STAGE_W + 20) {
          Object.assign(f, make(f.gold, f.gold));
          if (f.gold) f.y = rand(0, STAGE_H);
        }
        if (f.gold) {
          const a = 0.35 + 0.65 * Math.abs(Math.sin(f.phase * 1.7));
          const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 4);
          g.addColorStop(0, `rgba(255,236,160,${a})`);
          g.addColorStop(1, 'rgba(255,200,60,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r * 4, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(255,255,255,${0.35 + (f.r / 4.8) * 0.55})`;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [snow, gold]);

  return (
    <canvas
      ref={ref}
      width={STAGE_W}
      height={STAGE_H}
      className="pointer-events-none absolute inset-0 transition-opacity duration-1000"
      style={{ opacity }}
    />
  );
}

export default memo(Particles);
