import { useEffect, useRef, useState } from 'react';
import { animate, motion } from 'framer-motion';
import { peso } from '../../shared/constants';
import { Amount } from '../components/Peso';
import type { Countdown } from '../../shared/types';
import { clock } from '../lib/clock';
import { sound } from '../lib/sound';

/** Rolling peso counter. */
export function PesoCounter({
  value,
  className = '',
  style,
  signStyle,
}: {
  value: number;
  className?: string;
  style?: React.CSSProperties;
  signStyle?: React.CSSProperties;
}) {
  const [shown, setShown] = useState(value);
  const fromRef = useRef(value);
  useEffect(() => {
    const controls = animate(fromRef.current, value, {
      duration: 1.2,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => {
        fromRef.current = v;
        setShown(v);
      },
    });
    return () => controls.stop();
  }, [value]);
  return (
    <span className={className} style={{ fontVariantNumeric: 'tabular-nums', ...style }}>
      <Amount value={shown} signStyle={signStyle} />
    </span>
  );
}

/** Font size that keeps a peso amount within a given width. */
export function fitPesoSize(value: number | null, maxSize: number, maxWidth: number) {
  const chars = peso(value ?? 0).length;
  return Math.min(maxSize, maxWidth / (chars * 0.56));
}

function remainingOf(c: Countdown) {
  if (c.running && c.endsAt) return Math.max(0, c.endsAt - clock.now());
  return c.remainingMs;
}

/** Big circular countdown that ticks in sync with the server clock. */
export function CountdownRing({ countdown, size = 220 }: { countdown: Countdown; size?: number }) {
  const [ms, setMs] = useState(() => remainingOf(countdown));
  const lastSecond = useRef<number | null>(null);

  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const r = remainingOf(countdown);
      setMs(r);
      const sec = Math.ceil(r / 1000);
      if (countdown.running && lastSecond.current !== null && sec !== lastSecond.current && sec > 0) {
        sound.play('tick');
      }
      lastSecond.current = sec;
      if (countdown.running) raf = requestAnimationFrame(loop);
    };
    lastSecond.current = Math.ceil(remainingOf(countdown) / 1000);
    loop();
    return () => cancelAnimationFrame(raf);
  }, [countdown]);

  const total = Math.max(1, countdown.duration * 1000);
  const frac = Math.min(1, ms / total);
  const secs = Math.ceil(ms / 1000);
  const danger = secs <= 5;
  const done = ms <= 0;
  const r = size / 2 - 14;
  const circ = 2 * Math.PI * r;

  return (
    <motion.div
      className="relative flex items-center justify-center"
      style={{ width: size, height: size }}
      animate={danger && countdown.running ? { scale: [1, 1.08, 1] } : { scale: 1 }}
      transition={danger && countdown.running ? { duration: 1, repeat: Infinity } : { duration: 0.3 }}
    >
      <svg width={size} height={size} className="absolute inset-0 -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r + 8} fill="#1c0104" stroke="#f5c542" strokeWidth="5" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="16" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={danger ? '#ff3b4f' : '#2bff8a'}
          strokeWidth="16"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - frac)}
          style={{ filter: `drop-shadow(0 0 10px ${danger ? '#ff3b4f' : '#2bff8a'})` }}
        />
      </svg>
      <div className="relative flex flex-col items-center leading-none">
        {done ? (
          <span className="font-display text-center text-[#ff5a6b]" style={{ fontSize: size * 0.2 }}>
            ORAS
            <br />
            NA!
          </span>
        ) : (
          <span className="font-display" style={{ fontSize: size * 0.42, color: danger ? '#ff5a6b' : '#fff6d6' }}>
            {secs}
          </span>
        )}
      </div>
    </motion.div>
  );
}

/** A theatrical cone of light pointing at a spot on the stage. */
export function Spotlight({
  x,
  floorY,
  width = 700,
  visible = true,
  color = 'rgba(255,246,220,',
}: {
  x: number;
  floorY: number;
  width?: number;
  visible?: boolean;
  color?: string;
}) {
  return (
    <motion.div
      className="pointer-events-none absolute"
      style={{ left: 0, top: 0, width: 1920, height: 1080, mixBlendMode: 'screen' }}
      initial={{ opacity: 0 }}
      animate={{ opacity: visible ? 1 : 0 }}
      transition={{ duration: 0.8 }}
    >
      <motion.div
        className="absolute"
        animate={{ left: x - width / 2 }}
        transition={{ type: 'spring', stiffness: 60, damping: 18 }}
        style={{
          top: -40,
          width,
          height: floorY + 80,
          background: `linear-gradient(180deg, ${color}0.55) 0%, ${color}0.22) 60%, ${color}0.05) 100%)`,
          clipPath: 'polygon(43% 0, 57% 0, 100% 100%, 0 100%)',
          filter: 'blur(5px)',
        }}
      />
      <motion.div
        className="absolute rounded-[50%]"
        animate={{ left: x - width * 0.6 }}
        transition={{ type: 'spring', stiffness: 60, damping: 18 }}
        style={{
          top: floorY - 50,
          width: width * 1.2,
          height: 130,
          background: `radial-gradient(closest-side, ${color}0.55), ${color}0))`,
        }}
      />
    </motion.div>
  );
}

/** Lower-third style plaque with the contestant's name. */
export function Nameplate({ name, number }: { name: string; number: number }) {
  return (
    <motion.div
      className="absolute flex items-center gap-4 rounded-2xl gold-border px-7 py-3"
      style={{ left: 250, top: 132, maxWidth: 720, zIndex: 30, boxShadow: '0 12px 30px rgba(0,0,0,0.5)' }}
      initial={{ x: -80, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 120, damping: 16, delay: 0.2 }}
    >
      <span
        className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full font-display text-3xl"
        style={{ background: 'radial-gradient(circle at 35% 30%, #fff1b8, #f5c542 50%, #a87308)', color: '#4a0610' }}
      >
        {number}
      </span>
      <div className="min-w-0">
        <div className="text-[20px] font-extrabold tracking-[0.3em] text-gold-300">KALAHOK</div>
        <div
          className="truncate font-display leading-none text-white text-glow-white uppercase"
          style={{ fontSize: name.length > 18 ? Math.max(32, Math.round(48 * 18 / name.length)) : 48 }}
        >
          {name}
        </div>
      </div>
    </motion.div>
  );
}

/** Small logo badge for the top-right corner of in-game screens. */
export function CornerLogo({ eventTitle }: { eventTitle: string }) {
  return (
    <div className="absolute flex flex-col items-end" style={{ right: 250, top: 138, zIndex: 30 }}>
      <span className="font-display text-[44px] leading-none gold-fill" style={{ filter: 'drop-shadow(0 3px 0 #4a0610)' }}>
        PERA O BAYONG?
      </span>
      <span className="font-script text-[30px] font-bold leading-tight text-white/90">{eventTitle}</span>
    </div>
  );
}
