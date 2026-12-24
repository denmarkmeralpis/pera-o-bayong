import { useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { PublicRound, PublicSlot } from '../../../shared/types';
import Bayong from '../../components/Bayong';
import GoldText from '../../components/GoldText';
import PrizeArt from '../../components/PrizeArt';
import { Amount, PesoText } from '../../components/Peso';
import { Spotlight } from '../parts';
import { TONE_COLORS } from './QuickReveal';

const COUNT: Record<string, string> = { count3: '3', count2: '2', count1: '1' };

function fit(text: string, max: number, width: number, ratio = 0.52) {
  return Math.min(max, width / Math.max(1, text.length * ratio));
}

// ---------------------------------------------------------------------------

function GlowParticles() {
  const parts = useMemo(
    () =>
      Array.from({ length: 18 }, () => ({
        left: 200 + (Math.random() - 0.5) * 160,
        size: 10 + Math.random() * 12,
        x0: (Math.random() - 0.5) * 40,
        x1: (Math.random() - 0.5) * 300,
        dur: 1.4 + Math.random(),
        delay: Math.random() * 1.5,
      })),
    [],
  );
  return (
    <div className="pointer-events-none absolute" style={{ left: 960 - 200, top: 200, width: 400, height: 420, zIndex: 6 }}>
      {parts.map((p, i) => (
        <motion.div
          key={i}
          className="absolute rounded-full"
          style={{
            left: p.left,
            top: 400,
            width: p.size,
            height: p.size,
            background: 'radial-gradient(circle, #fffbe0, #ffd968 50%, rgba(255,200,60,0))',
          }}
          animate={{ y: [0, -400], x: [p.x0, p.x1], opacity: [0, 1, 0] }}
          transition={{ duration: p.dur, repeat: Infinity, delay: p.delay }}
        />
      ))}
    </div>
  );
}

function Lineup({ round }: { round: PublicRound }) {
  const n = round.slots.length;
  const perRow = n <= 5 ? n : Math.ceil(n / 2);
  const cardW = Math.min(320, 1480 / perRow - 26);
  const chosenOrder = round.selected !== null ? (round.slots[round.selected].revealOrder ?? 0) : 0;
  const rows = n <= 5 ? [round.slots] : [round.slots.slice(0, perRow), round.slots.slice(perRow)];

  const card = (slot: PublicSlot) => {
    const i = slot.number - 1;
    const chosen = i === round.selected;
    const late = (slot.revealOrder ?? 0) > chosenOrder;
    const delay = late ? 0.4 + ((slot.revealOrder ?? 0) - chosenOrder - 1) * 0.7 : 0;
    return (
      <motion.div
        key={i}
        className="relative flex flex-col items-center rounded-3xl px-3 pb-4 pt-12"
        style={{
          width: cardW,
          background: chosen
            ? 'linear-gradient(180deg, rgba(255,214,90,0.35), rgba(90,6,18,0.95))'
            : 'linear-gradient(180deg, rgba(255,255,255,0.12), rgba(30,2,6,0.92))',
          border: chosen ? '6px solid #ffe27a' : '3px solid rgba(255,220,140,0.45)',
          boxShadow: chosen ? '0 0 50px rgba(255,214,90,0.7)' : '0 16px 30px rgba(0,0,0,0.45)',
        }}
        initial={{ rotateY: 90, opacity: 0, scale: 0.8 }}
        animate={{ rotateY: 0, opacity: 1, scale: chosen ? 1.06 : 1 }}
        transition={{ delay, type: 'spring', stiffness: 120, damping: 14 }}
      >
        <div
          className="absolute -top-8 flex h-16 w-16 items-center justify-center rounded-full font-display text-[36px]"
          style={{ background: 'radial-gradient(circle at 35% 30%, #e8384f, #8f0f20 60%, #4a0610)', border: '4px solid #f5c542' }}
        >
          {slot.number}
        </div>
        {chosen && (
          <div className="absolute -top-14 right-[-14px] rotate-6 rounded-xl bg-gold-400 px-3 py-1 font-display text-[22px] text-wine-900 shadow-lg">
            PINILI
          </div>
        )}
        {slot.prize ? (
          <>
            <PrizeArt image={slot.prize.image} category={slot.prize.category} size={cardW * 0.72} />
            <div className="mt-2 text-center font-display leading-tight text-white" style={{ fontSize: Math.max(22, cardW / 8.5) }}>
              {slot.prize.name}
            </div>
            <div className="font-display leading-none gold-fill" style={{ fontSize: Math.max(30, cardW / 5.5) }}>
              <Amount value={slot.prize.value} gold />
            </div>
          </>
        ) : (
          <Bayong width={cardW * 0.7} number={slot.number} variant={i} />
        )}
      </motion.div>
    );
  };

  return (
    <motion.div className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="absolute left-0 right-0 flex justify-center" style={{ top: 120 }}>
        <GoldText size={84} depth={8}>
          ANG LAMAN NG BAWAT BAYONG
        </GoldText>
      </div>
      <div className="absolute left-0 right-0 flex flex-col items-center justify-center gap-14" style={{ top: 270, bottom: 60, perspective: 1200 }}>
        {rows.map((rowSlots, k) => (
          <div key={k} className="flex items-start justify-center gap-6">
            {rowSlots.map(card)}
          </div>
        ))}
      </div>
    </motion.div>
  );
}

// ---------------------------------------------------------------------------

export default function Reveal({ round }: { round: PublicRound }) {
  const rv = round.reveal;
  const sel = round.selected ?? 0;
  const stage = rv?.stage ?? 'open';
  const open = stage === 'open';
  const prize = open ? (rv?.prize ?? round.slots[sel]?.prize ?? null) : null;
  const outcome = round.outcome;
  const reaction = outcome?.reaction ?? rv?.reaction ?? null;
  const tone = reaction ? TONE_COLORS[reaction.tone] : TONE_COLORS.neutral;
  const shaking = stage === 'shake' || stage === 'glow' || stage.startsWith('count');
  const glowing = stage === 'glow' || stage.startsWith('count') || open;
  const showLineup = !!round.revealAllAt;
  const decision = round.decision;

  return (
    <motion.div className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.8 }}>
      <AnimatePresence mode="wait">
        {showLineup ? (
          <Lineup key="lineup" round={round} />
        ) : (
          <motion.div key="main" className="absolute inset-0" exit={{ opacity: 0, scale: 0.95 }} transition={{ duration: 0.5 }}>
            {/* spotlight */}
            <Spotlight
              x={open ? 960 : 960}
              floorY={open ? 1000 : 900}
              width={open ? 1300 : 760}
              visible={stage !== 'darken'}
            />

            {/* context line before the reveal */}
            <AnimatePresence>
              {!open && !COUNT[stage] && (
                <motion.div
                  key="ctx"
                  className="absolute left-0 right-0 flex flex-col items-center"
                  style={{ top: 110 }}
                  initial={{ opacity: 0, y: -30 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -30 }}
                  transition={{ delay: 0.4 }}
                >
                  <div className="text-[44px] font-extrabold uppercase tracking-[0.2em] text-white/90">
                    {decision === 'pera' && round.offer ? (
                      <>
                        Nag-PERA ka ng <Amount value={round.offer} />… pero
                      </>
                    ) : (
                      'Ang laman ng'
                    )}
                  </div>
                  <GoldText size={96} depth={9}>
                    {decision === 'pera' ? `ANO ANG NASA BAYONG #${sel + 1}?` : `BAYONG #${sel + 1} AY…`}
                  </GoldText>
                </motion.div>
              )}
            </AnimatePresence>

            {/* the bayong */}
            <motion.div
              className="absolute left-0 top-0"
              style={{ width: 300, height: 360, zIndex: 5 }}
              initial={{ x: 810, y: 440, scale: 0.9, opacity: 0 }}
              animate={
                open
                  ? { x: 480 - 150, y: 690 - 180, scale: 0.82, opacity: 1 }
                  : { x: 810, y: 440, scale: stage === 'darken' ? 1.2 : 1.45, opacity: 1 }
              }
              transition={{ type: 'spring', stiffness: 60, damping: 14 }}
            >
              <motion.div
                animate={
                  shaking
                    ? {
                        rotate: [0, -4, 4, -6, 6, -3, 3, 0],
                        x: [0, -5, 5, -7, 7, 0],
                        y: stage.startsWith('count') ? [0, -14, 0] : 0,
                      }
                    : { rotate: 0, x: 0, y: 0 }
                }
                transition={
                  shaking ? { duration: stage === 'shake' ? 0.6 : stage === 'glow' ? 0.4 : 0.28, repeat: Infinity } : { duration: 0.3 }
                }
              >
                <Bayong number={sel + 1} variant={sel} open={open} glow={glowing} />
              </motion.div>
              {open && (
                <div
                  className="absolute whitespace-nowrap text-center font-display text-[56px] text-gold-200"
                  style={{ top: 372, left: -200, right: -200 }}
                >
                  BAYONG #{sel + 1}
                </div>
              )}
            </motion.div>

            {/* golden particles escaping during the glow */}
            {glowing && !open && <GlowParticles />}

            {/* 3 – 2 – 1 */}
            <AnimatePresence>
              {COUNT[stage] && (
                <motion.div
                  key={stage}
                  className="absolute flex items-center justify-center"
                  style={{ left: 960 - 300, top: 250 - 300, width: 600, height: 600, zIndex: 10 }}
                  initial={{ scale: 2.6, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.4, opacity: 0, transition: { duration: 0.12 } }}
                  transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                >
                  <GoldText size={300} depth={16}>
                    {COUNT[stage]}
                  </GoldText>
                </motion.div>
              )}
            </AnimatePresence>

            {/* the prize */}
            <AnimatePresence>
              {open && prize && (
                <motion.div
                  key="prize"
                  className="absolute flex flex-col items-center"
                  style={{ left: 960 - 420, width: 840, top: 268, zIndex: 8 }}
                  initial={{ x: -480, y: 420, scale: 0.1, opacity: 0 }}
                  animate={{ x: 0, y: 0, scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 90, damping: 13, delay: 0.25 }}
                >
                  <motion.div animate={{ y: [0, -12, 0] }} transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut', delay: 1.5 }}>
                    <div
                      className="absolute rounded-full"
                      style={{
                        left: -60,
                        top: -60,
                        width: 480,
                        height: 480,
                        background: 'radial-gradient(circle, rgba(255,230,150,0.55), rgba(255,200,60,0) 65%)',
                      }}
                    />
                    <PrizeArt image={prize.image} category={prize.category} size={320} />
                  </motion.div>
                  <div className="mt-1 text-center font-display leading-[1.05] text-white text-glow-white" style={{ fontSize: fit(prize.name, 84, 800, 0.5) }}>
                    {prize.name}
                  </div>
                  <div className="font-display leading-none gold-fill-anim" style={{ fontSize: 112, filter: 'drop-shadow(0 6px 0 #4a0610)' }}>
                    <Amount value={prize.value} gold />
                  </div>
                  {prize.message && (
                    <motion.div
                      className="mt-1 text-center font-script text-[42px] font-bold leading-tight text-gold-100"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 1.2 }}
                    >
                      “{prize.message}”
                    </motion.div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* header at open: label first, then the reaction */}
            <AnimatePresence>
              {open && reaction && (
                <motion.div
                  key="reaction"
                  className="absolute left-0 right-0 flex flex-col items-center"
                  style={{ top: 72, zIndex: 12 }}
                  initial={{ scale: 0, rotate: -8, opacity: 0 }}
                  animate={{ scale: 1, rotate: 0, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 180, damping: 11, delay: 1.5 }}
                >
                  <motion.div
                    className="font-display leading-none"
                    style={{
                      fontSize: fit(reaction.headline, 124, 1380, 0.58),
                      color: tone.text,
                      textShadow: `0 0 40px ${tone.glow}, 0 8px 0 rgba(0,0,0,0.6)`,
                    }}
                    animate={{ scale: [1, 1.05, 1] }}
                    transition={{ duration: 1.4, repeat: Infinity, delay: 2 }}
                  >
                    {reaction.headline}
                  </motion.div>
                  {reaction.subline && (
                    <div className="mt-2 text-[38px] font-bold text-white/90">
                      <PesoText text={reaction.subline} />
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* outcome box on the right */}
            <AnimatePresence>
              {open && outcome && (
                <motion.div
                  key="outcome"
                  className="absolute flex flex-col items-center rounded-[30px] px-6 py-6 text-center"
                  style={{
                    left: 1360,
                    top: 470,
                    width: 360,
                    zIndex: 9,
                    background: outcome.decision === 'pera' ? 'linear-gradient(180deg,#0d6e44,#04281a)' : 'linear-gradient(180deg,#8f0f20,#2e0308)',
                    border: '5px solid #f5c542',
                    boxShadow: '0 20px 50px rgba(0,0,0,0.55)',
                  }}
                  initial={{ x: 400, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ delay: 2, type: 'spring', stiffness: 90, damping: 15 }}
                >
                  <div className="text-[24px] font-extrabold uppercase tracking-[0.2em] text-gold-200">Pinili mo</div>
                  <div className="font-display text-[72px] leading-none text-white">{outcome.decision === 'pera' ? 'PERA' : 'BAYONG'}</div>
                  <div className="mt-3 text-[24px] font-extrabold uppercase tracking-[0.15em] text-gold-200">
                    {outcome.decision === 'pera' ? 'Napanalunan' : 'Tinanggihang alok'}
                  </div>
                  <div
                    className={`font-display text-[64px] leading-none ${outcome.decision === 'pera' ? 'gold-fill' : 'text-white/70 line-through decoration-[#ff3b4f] decoration-[6px]'}`}
                  >
                    {outcome.offer ? <Amount value={outcome.offer} gold={outcome.decision === 'pera'} /> : '—'}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
