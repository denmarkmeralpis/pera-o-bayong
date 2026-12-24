import { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { AnimatePresence, motion } from 'framer-motion';
import { PesoSign } from '../components/Peso';
import { fxBus } from '../lib/bus';
import { STAGE_H, STAGE_W } from './Stage';

const COLORS = ['#f5c542', '#ffe27a', '#d6283f', '#13915a', '#ffffff', '#2bb673'];

interface Batch {
  id: number;
  kind: 'coins' | 'emoji';
  items: { x: number; delay: number; dur: number; rot: number; size: number; char?: string }[];
}

let batchId = 0;

/** Confetti, fireworks, coin showers, flashes and emoji rain. */
export default function FxLayer() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fireRef = useRef<confetti.CreateTypes | null>(null);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [flash, setFlash] = useState<{ id: number; color: string } | null>(null);
  const [sweep, setSweep] = useState(0);

  useEffect(() => {
    if (!canvasRef.current) return;
    const fire = confetti.create(canvasRef.current, { resize: false, useWorker: false });
    fireRef.current = fire;
    return () => {
      fire.reset();
      fireRef.current = null;
    };
  }, []);

  useEffect(() => {
    const timers: number[] = [];
    const later = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
    const off = fxBus.on((fx) => {
      const fire = fireRef.current;
      switch (fx.type) {
        case 'confetti': {
          if (!fire) return;
          const p = fx.power ?? 1;
          const base = { colors: COLORS, ticks: 260, gravity: 0.9, scalar: 1.4 };
          void fire({ ...base, particleCount: Math.round(140 * p), spread: 80, startVelocity: 55, origin: { x: 0.5, y: 0.65 } });
          later(250, () => {
            void fire({ ...base, particleCount: Math.round(90 * p), angle: 60, spread: 60, startVelocity: 70, origin: { x: 0, y: 0.9 } });
            void fire({ ...base, particleCount: Math.round(90 * p), angle: 120, spread: 60, startVelocity: 70, origin: { x: 1, y: 0.9 } });
          });
          break;
        }
        case 'fireworks': {
          if (!fire) return;
          const end = Date.now() + (fx.seconds ?? 3) * 1000;
          const burst = () => {
            if (Date.now() > end) return;
            void fire({
              particleCount: 70,
              startVelocity: 32,
              spread: 360,
              ticks: 120,
              gravity: 0.7,
              scalar: 1.2,
              colors: COLORS,
              origin: { x: 0.15 + Math.random() * 0.7, y: 0.12 + Math.random() * 0.35 },
            });
            later(320 + Math.random() * 260, burst);
          };
          burst();
          break;
        }
        case 'coins':
        case 'emoji': {
          const count = fx.type === 'coins' ? (fx.count ?? 26) : (fx.count ?? 30);
          const id = ++batchId;
          const items = Array.from({ length: count }, () => ({
            x: 120 + Math.random() * (STAGE_W - 240),
            delay: Math.random() * 0.9,
            dur: 1.6 + Math.random() * 1.2,
            rot: (Math.random() - 0.5) * 900,
            size: fx.type === 'coins' ? 46 + Math.random() * 30 : 60 + Math.random() * 40,
            char: fx.type === 'emoji' ? fx.emojis[Math.floor(Math.random() * fx.emojis.length)] : undefined,
          }));
          setBatches((b) => [...b, { id, kind: fx.type, items }]);
          later(3600, () => setBatches((b) => b.filter((x) => x.id !== id)));
          break;
        }
        case 'flash': {
          setFlash({ id: Date.now(), color: fx.color ?? '#fff7d6' });
          break;
        }
        case 'spotlight': {
          setSweep((s) => s + 1);
          break;
        }
        default:
          break;
      }
    });
    return () => {
      off();
      timers.forEach(clearTimeout);
    };
  }, []);

  return (
    <div className="pointer-events-none absolute inset-0" style={{ zIndex: 60 }}>
      <AnimatePresence>
        {sweep > 0 && (
          <motion.div
            key={sweep}
            className="absolute"
            style={{
              top: -100,
              width: 700,
              height: 1400,
              background: 'linear-gradient(180deg, rgba(255,248,220,0.55), rgba(255,240,200,0) 85%)',
              clipPath: 'polygon(42% 0, 58% 0, 100% 100%, 0 100%)',
              mixBlendMode: 'screen',
              filter: 'blur(4px)',
              transformOrigin: '50% 0',
            }}
            initial={{ left: -400, rotate: 25, opacity: 0 }}
            animate={{ left: [-400, 1600, 610], rotate: [25, -25, 0], opacity: [0, 1, 1, 0] }}
            transition={{ duration: 2.6, ease: 'easeInOut' }}
          />
        )}
      </AnimatePresence>
      {batches.map((b) =>
        b.items.map((it, i) => (
          <motion.div
            key={`${b.id}-${i}`}
            className="absolute"
            style={{ left: it.x, top: -100, fontSize: it.size }}
            initial={{ y: 0, rotate: 0, opacity: 1 }}
            animate={{ y: STAGE_H + 200, rotate: it.rot }}
            transition={{ duration: it.dur, delay: it.delay, ease: 'easeIn' }}
          >
            {b.kind === 'coins' ? (
              <div
                className="flex items-center justify-center rounded-full font-display"
                style={{
                  width: it.size,
                  height: it.size,
                  fontSize: it.size * 0.55,
                  color: '#7d5606',
                  background: 'radial-gradient(circle at 35% 30%, #fffbe0, #ffd968 35%, #e0a91b 70%, #9b6a06)',
                  boxShadow: 'inset 0 0 0 3px #b5800d, 0 6px 14px rgba(0,0,0,0.35)',
                }}
              >
                <PesoSign />
              </div>
            ) : (
              <span>{it.char}</span>
            )}
          </motion.div>
        )),
      )}
      <canvas ref={canvasRef} width={STAGE_W} height={STAGE_H} className="absolute inset-0" />
      <AnimatePresence>
        {flash && (
          <motion.div
            key={flash.id}
            className="absolute inset-0"
            style={{ background: flash.color }}
            initial={{ opacity: 0.95 }}
            animate={{ opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.7, ease: 'easeOut' }}
            onAnimationComplete={() => setFlash(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
