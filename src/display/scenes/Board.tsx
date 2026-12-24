import { useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

import type { Phase, PublicRound, PublicSlot, PublicState } from '../../../shared/types';
import Bayong from '../../components/Bayong';
import GoldText from '../../components/GoldText';
import PrizeArt from '../../components/PrizeArt';
import { Amount } from '../../components/Peso';
import { CornerLogo, CountdownRing, Nameplate, PesoCounter, Spotlight, fitPesoSize } from '../parts';
import QuickReveal from './QuickReveal';

// ---------------------------------------------------------------------------
// Bayong positions per phase (stage coordinates, centre of each bayong)
// ---------------------------------------------------------------------------

export const BAYONG_W = 300;
export const BAYONG_H = 360;

interface BPos {
  x: number;
  y: number;
  scale: number;
  opacity: number;
  dim: number;
  z: number;
}

function row(count: number, y: number, spacing: number, scale: number) {
  const total = (count - 1) * spacing;
  return Array.from({ length: count }, (_, i) => ({ x: 960 - total / 2 + i * spacing, y, scale }));
}

function grid(n: number) {
  if (n <= 5) {
    const scale = n <= 3 ? 1.22 : n === 4 ? 1.0 : 0.86;
    return row(n, 655, Math.min(480, 1460 / n), scale);
  }
  const top = Math.ceil(n / 2);
  const scale = n <= 8 ? 0.8 : 0.72;
  const spacing = Math.min(330, 1460 / top);
  return [...row(top, 505, spacing, scale), ...row(n - top, 852, spacing, scale)];
}

export const STRIP_Y = 962;

function layout(phase: Phase, r: PublicRound): BPos[] {
  const n = r.slots.length;
  const sel = r.selected;
  if (phase === 'choose' && (!r.locked || sel === null)) {
    return grid(n).map((p) => ({ ...p, opacity: 1, dim: 0, z: 5 }));
  }
  const others = r.slots.map((_, i) => i).filter((i) => i !== sel);
  const strip = row(others.length, STRIP_Y, Math.min(175, 1400 / Math.max(1, others.length)), 0.4);
  const out: BPos[] = [];
  others.forEach((idx, k) => {
    let dim = 0;
    let opacity = 1;
    if (phase === 'choose') {
      dim = 0.55;
      opacity = 0.8;
    } else if (phase === 'decision') {
      dim = r.decision === 'bayong' ? 0.7 : 0.45;
      opacity = r.decision === 'bayong' ? 0.45 : 0.85;
    }
    if (r.reveal?.kind === 'quick' && r.reveal.index === idx) opacity = 0;
    out[idx] = { ...strip[k], opacity, dim, z: 4 };
  });
  if (sel !== null) {
    let p: Omit<BPos, 'opacity' | 'dim' | 'z'> = { x: 960, y: 610, scale: 1.42 };
    if (phase === 'offer') p = { x: 1360, y: 630, scale: 0.68 };
    if (phase === 'decision') p = r.decision === 'pera' ? { x: 1590, y: 610, scale: 0.55 } : { x: 960, y: 600, scale: 1.3 };
    out[sel] = { ...p, opacity: 1, dim: 0, z: 20 };
  }
  return out;
}

// ---------------------------------------------------------------------------

function RevealedBadge({ slot }: { slot: PublicSlot }) {
  if (!slot.prize) return null;
  return (
    <>
      <div className="absolute left-1/2 -translate-x-1/2" style={{ top: 20 }}>
        <PrizeArt image={slot.prize.image} category={slot.prize.category} size={220} />
      </div>
      <div
        className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-6 py-1 font-display text-white"
        style={{
          top: 262,
          fontSize: 66,
          background: 'linear-gradient(180deg,#b3152b,#5c0612)',
          border: '5px solid #f5c542',
          boxShadow: '0 8px 18px rgba(0,0,0,0.5)',
        }}
      >
        <Amount value={slot.prize.value} />
      </div>
    </>
  );
}

function BayongLayer({ phase, round }: { phase: Phase; round: PublicRound }) {
  const positions = useMemo(() => layout(phase, round), [phase, round]);
  return (
    <>
      {round.slots.map((slot, i) => {
        const pos = positions[i];
        if (!pos) return null;
        const isSel = round.selected === i && round.locked;
        const isTentative = round.tentative === i && !round.locked;
        return (
          <motion.div
            key={i}
            className="absolute left-0 top-0"
            style={{ width: BAYONG_W, height: BAYONG_H, zIndex: pos.z }}
            initial={{ x: pos.x - BAYONG_W / 2, y: pos.y - BAYONG_H / 2 + 400, scale: pos.scale, opacity: 0 }}
            animate={{ x: pos.x - BAYONG_W / 2, y: pos.y - BAYONG_H / 2, scale: pos.scale, opacity: pos.opacity }}
            transition={{ type: 'spring', stiffness: 65, damping: 15, delay: phase === 'choose' && !round.locked ? i * 0.08 : 0 }}
          >
            <div
              style={{
                filter: isSel
                  ? 'drop-shadow(0 0 18px rgba(255,214,90,0.95)) drop-shadow(0 0 46px rgba(255,170,30,0.7))'
                  : isTentative
                    ? 'drop-shadow(0 0 20px rgba(255,255,255,0.9))'
                    : `brightness(${1 - pos.dim * 0.65}) saturate(${1 - pos.dim * 0.5})`,
                transition: 'filter 0.8s',
              }}
            >
              <motion.div
                animate={
                  isTentative
                    ? { y: [0, -26, 0], rotate: [-3, 3, -3] }
                    : isSel && phase === 'choose'
                      ? { y: [0, -10, 0], rotate: 0 }
                      : { y: 0, rotate: 0 }
                }
                transition={isTentative || (isSel && phase === 'choose') ? { duration: isTentative ? 0.9 : 2.4, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.4 }}
              >
                <Bayong number={i + 1} variant={i} open={slot.revealed} glow={isSel && phase !== 'offer'} />
              </motion.div>
            </div>
            {slot.revealed && <RevealedBadge slot={slot} />}
            <AnimatePresence>
              {isTentative && (
                <motion.div
                  className="absolute left-1/2 -translate-x-1/2 text-center"
                  style={{ top: -120 }}
                  initial={{ opacity: 0, y: -30 }}
                  animate={{ opacity: 1, y: [0, 16, 0] }}
                  exit={{ opacity: 0 }}
                  transition={{ y: { duration: 0.8, repeat: Infinity } }}
                >
                  <div className="font-display text-[84px] leading-none text-gold-300 text-glow-gold">▼</div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        );
      })}
    </>
  );
}

// ---------------------------------------------------------------------------

function Header({ children, top = 236 }: { children: React.ReactNode; top?: number }) {
  return (
    <div className="absolute left-0 right-0 flex justify-center" style={{ top, zIndex: 25 }}>
      {children}
    </div>
  );
}

function Stamp({ text, color }: { text: string; color: string }) {
  return (
    <motion.div
      className="font-display rounded-3xl px-12 py-2"
      style={{
        fontSize: 120,
        lineHeight: 1.05,
        color: '#fff',
        background: color,
        border: '8px solid #f5c542',
        boxShadow: '0 0 0 6px rgba(0,0,0,0.35), 0 20px 50px rgba(0,0,0,0.55), inset 0 0 40px rgba(0,0,0,0.3)',
        textShadow: '0 6px 0 rgba(0,0,0,0.35)',
      }}
      initial={{ scale: 3.5, opacity: 0, rotate: -18 }}
      animate={{ scale: 1, opacity: 1, rotate: -5 }}
      transition={{ type: 'spring', stiffness: 260, damping: 16 }}
    >
      {text}
    </motion.div>
  );
}

function OBadge() {
  return (
    <motion.div
      className="flex items-center justify-center rounded-full font-display"
      style={{
        width: 170,
        height: 170,
        fontSize: 104,
        color: '#fff6d6',
        background: 'radial-gradient(circle at 35% 30%, #e8384f, #8f0f20 60%, #4a0610)',
        border: '8px solid #f5c542',
        boxShadow: '0 0 40px rgba(255,200,80,0.6), 0 20px 40px rgba(0,0,0,0.5)',
      }}
      animate={{ rotate: [0, -6, 6, 0] }}
      transition={{ duration: 4, repeat: Infinity }}
    >
      O
    </motion.div>
  );
}

const PANEL_TOP = 372;
const PANEL_H = 462;
const PANEL_W = 670;

function PeraPanel({ round, phase }: { round: PublicRound; phase: Phase }) {
  const offer = round.offer;
  const pending = round.pendingDecision;
  const decided = phase === 'decision';
  const isPera = round.decision === 'pera';
  const removed = decided && !isPera;
  const delta = offer !== null && round.offerPrev !== null ? offer - round.offerPrev : null;

  let animate: Record<string, number> = { x: 0, scale: 1, opacity: 1 };
  if (pending === 'bayong') animate = { x: 0, scale: 0.96, opacity: 0.35 };
  if (pending === 'pera') animate = { x: 0, scale: 1.04, opacity: 1 };
  if (decided && isPera) animate = { x: 400, scale: 1.1, opacity: 1 };
  if (removed) animate = { x: -900, scale: 0.8, opacity: 0 };

  return (
    <motion.div
      className="absolute rounded-[36px] panel-glass-green"
      style={{ left: 225, top: PANEL_TOP, width: PANEL_W, height: PANEL_H, zIndex: 10 }}
      initial={{ x: -700, opacity: 0 }}
      animate={animate}
      transition={{ type: 'spring', stiffness: 70, damping: 16, delay: removed ? 1.1 : 0 }}
    >
      <div className="absolute inset-0 rounded-[36px]" style={{ border: '5px solid #f5c542' }} />
      {(round.finalOffer || pending === 'pera') && (
        <motion.div
          className="absolute inset-[-10px] rounded-[44px]"
          style={{ border: `6px solid ${round.finalOffer ? '#ff3b4f' : '#ffe27a'}` }}
          animate={{ opacity: [0.2, 1, 0.2], scale: [1, 1.015, 1] }}
          transition={{ duration: 1, repeat: Infinity }}
        />
      )}
      <div className="absolute left-0 right-0 flex justify-center" style={{ top: 22 }}>
        <GoldText size={92} depth={8} extrude="#04281a">
          PERA
        </GoldText>
      </div>

      <div className="absolute left-0 right-0 flex items-center justify-center" style={{ top: 140, height: 220 }}>
        {offer === null ? (
          <motion.span
            className="font-display text-[150px] text-white/80"
            animate={{ opacity: [0.4, 1, 0.4] }}
            transition={{ duration: 1.6, repeat: Infinity }}
          >
            ₱ ???
          </motion.span>
        ) : (
          <motion.div
            key={round.offerSeq}
            initial={{ scale: 1.35, filter: 'brightness(2)' }}
            animate={{ scale: 1, filter: 'brightness(1)' }}
            transition={{ type: 'spring', stiffness: 220, damping: 12 }}
            className="relative"
          >
            <PesoCounter
              value={offer}
              className="font-display text-white"
              style={{
                fontSize: fitPesoSize(offer, 170, 600),
                textShadow: '0 0 30px rgba(120,255,180,0.55), 0 8px 0 #04281a, 0 14px 24px rgba(0,0,0,0.6)',
              }}
              signStyle={{ filter: 'drop-shadow(0 8px 0 #04281a) drop-shadow(0 0 18px rgba(120,255,180,0.5))' }}
            />
            {removed && (
              <motion.div
                className="absolute left-[-4%] top-1/2 h-[18px] rounded-full bg-[#ff3b4f]"
                style={{ boxShadow: '0 0 20px #ff3b4f', transformOrigin: 'left center' }}
                initial={{ width: 0, rotate: -8 }}
                animate={{ width: '108%' }}
                transition={{ delay: 0.3, duration: 0.5 }}
              />
            )}
          </motion.div>
        )}
        {/* burst ring on every new offer */}
        <AnimatePresence>
          {round.offerSeq > 0 && !decided && (
            <motion.div
              key={`ring-${round.offerSeq}`}
              className="pointer-events-none absolute rounded-full"
              style={{ width: 300, height: 300, border: '8px solid #ffe27a' }}
              initial={{ scale: 0.3, opacity: 1 }}
              animate={{ scale: 2.4, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.9, ease: 'easeOut' }}
            />
          )}
        </AnimatePresence>
        <AnimatePresence>
          {round.offerSeq > 0 && !decided && (
            <motion.div
              key={`delta-${round.offerSeq}`}
              className="pointer-events-none absolute font-display"
              style={{
                right: 26,
                top: -6,
                fontSize: 48,
                color: delta !== null && delta < 0 ? '#ff6b7d' : '#7dffb5',
                textShadow: '0 4px 0 rgba(0,0,0,0.5)',
              }}
              initial={{ y: 30, opacity: 0, scale: 0.6 }}
              animate={{ y: -20, opacity: [0, 1, 1, 0], scale: 1 }}
              transition={{ duration: 2.2, times: [0, 0.15, 0.75, 1] }}
            >
              {delta === null || delta === 0 ? 'BAGONG ALOK!' : <Amount value={Math.abs(delta)} prefix={delta > 0 ? '+' : '−'} />}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="absolute left-0 right-0 text-center text-[34px] font-extrabold uppercase tracking-[0.18em] text-gold-200" style={{ top: 380 }}>
        {decided && isPera ? 'Garantisadong panalo!' : offer === null ? 'Hinihintay ang alok…' : 'Garantisadong cash'}
      </div>

      <AnimatePresence>
        {round.finalOffer && !decided && (
          <motion.div
            className="absolute font-display"
            style={{
              right: -40,
              top: -44,
              fontSize: 48,
              padding: '10px 28px',
              color: '#fff',
              background: 'linear-gradient(180deg,#ff3b4f,#9b0a1f)',
              border: '5px solid #ffe27a',
              borderRadius: 18,
              boxShadow: '0 10px 30px rgba(0,0,0,0.5), 0 0 30px rgba(255,59,79,0.7)',
            }}
            initial={{ scale: 0, rotate: 30 }}
            animate={{ scale: [1, 1.08, 1], rotate: 8 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{ scale: { duration: 0.9, repeat: Infinity }, rotate: { type: 'spring' } }}
          >
            HULING ALOK!
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function BayongPanel({ round, phase }: { round: PublicRound; phase: Phase }) {
  const pending = round.pendingDecision;
  const decided = phase === 'decision';
  let animate: Record<string, number> = { x: 0, scale: 1, opacity: 1 };
  if (pending === 'pera') animate = { x: 0, scale: 0.96, opacity: 0.35 };
  if (pending === 'bayong') animate = { x: 0, scale: 1.04, opacity: 1 };
  if (decided) animate = { x: round.decision === 'pera' ? 300 : 0, scale: 0.9, opacity: 0 };
  return (
    <motion.div
      className="absolute rounded-[36px] panel-glass"
      style={{ left: 1025, top: PANEL_TOP, width: PANEL_W, height: PANEL_H, zIndex: 3 }}
      initial={{ x: 700, opacity: 0 }}
      animate={animate}
      transition={{ type: 'spring', stiffness: 70, damping: 16 }}
    >
      <div className="absolute inset-0 rounded-[36px]" style={{ border: '5px solid #f5c542' }} />
      {pending === 'bayong' && (
        <motion.div
          className="absolute inset-[-10px] rounded-[44px]"
          style={{ border: '6px solid #ffe27a' }}
          animate={{ opacity: [0.2, 1, 0.2], scale: [1, 1.015, 1] }}
          transition={{ duration: 1, repeat: Infinity }}
        />
      )}
      <div className="absolute left-0 right-0 flex justify-center" style={{ top: 22 }}>
        <GoldText size={92} depth={8}>
          BAYONG
        </GoldText>
      </div>
      <div className="absolute left-0 right-0 text-center text-[34px] font-extrabold uppercase tracking-[0.18em] text-gold-200" style={{ top: 380 }}>
        Misteryosong premyo
      </div>
    </motion.div>
  );
}

// ---------------------------------------------------------------------------

export default function Board({ state }: { state: PublicState }) {
  const round = state.round!;
  const phase = state.phase;
  const sel = round.selected;
  const countdownVisible = state.countdown.visible && (phase === 'choose' || phase === 'offer');
  const isOffer = phase === 'offer';
  const isDecision = phase === 'decision';

  return (
    <motion.div className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.6 }}>
      <Nameplate name={round.contestant} number={round.number} />
      {phase === 'choose' && !countdownVisible && <CornerLogo eventTitle={state.eventTitle} />}

      {/* spotlight on the chosen bayong */}
      <Spotlight
        x={phase === 'choose' ? 960 : isDecision && round.decision === 'bayong' ? 960 : 1360}
        floorY={phase === 'offer' ? 790 : 880}
        width={phase === 'offer' ? 520 : 760}
        visible={round.locked && (phase === 'choose' || (isDecision && round.decision === 'bayong'))}
      />

      {/* headers */}
      <AnimatePresence mode="wait">
        {phase === 'choose' && !round.locked && (
          <motion.div key="q" initial={{ opacity: 0, y: -30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -30 }}>
            <Header>
              <div className="font-display text-[78px] text-white text-glow-white">ALING BAYONG ANG PIPILIIN MO?</div>
            </Header>
          </motion.div>
        )}
        {phase === 'choose' && round.locked && sel !== null && (
          <motion.div key="locked" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
            <Header>
              <GoldText size={88} depth={9}>
                BAYONG #{sel + 1} ANG NAPILI!
              </GoldText>
            </Header>
          </motion.div>
        )}
        {isOffer && !round.pendingDecision && (
          <motion.div key="pob" initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.7 }}>
            <Header top={250}>
              <GoldText size={100} depth={10}>
                PERA O BAYONG?
              </GoldText>
            </Header>
          </motion.div>
        )}
        {isOffer && round.pendingDecision && (
          <motion.div key="sure" initial={{ opacity: 0, scale: 1.4 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
            <Header top={256}>
              <motion.div
                className="font-display text-[84px] leading-none text-white"
                style={{ textShadow: '0 0 30px rgba(255,59,79,0.9), 0 8px 0 #4a0610' }}
                animate={{ scale: [1, 1.05, 1] }}
                transition={{ duration: 0.9, repeat: Infinity }}
              >
                {round.pendingDecision === 'pera' ? 'PERA?' : 'BAYONG?'} SIGURADO KA NA BA?
              </motion.div>
            </Header>
          </motion.div>
        )}
        {isDecision && (
          <motion.div key="stamp" exit={{ opacity: 0 }}>
            <Header top={214}>
              <Stamp
                text={round.decision === 'pera' ? 'PERA!' : 'BAYONG!'}
                color={round.decision === 'pera' ? 'linear-gradient(180deg,#13915a,#04281a)' : 'linear-gradient(180deg,#d6283f,#5c0612)'}
              />
            </Header>
          </motion.div>
        )}
      </AnimatePresence>

      {/* PERA vs BAYONG panels */}
      {(isOffer || isDecision) && (
        <>
          <PeraPanel round={round} phase={phase} />
          <BayongPanel round={round} phase={phase} />
        </>
      )}

      {/* centre: O badge / countdown */}
      {isOffer && (
        <div className="absolute flex items-center justify-center" style={{ left: 960 - 130, top: PANEL_TOP + PANEL_H / 2 - 130, width: 260, height: 260, zIndex: 15 }}>
          <AnimatePresence mode="wait">
            {countdownVisible ? (
              <motion.div key="cd" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}>
                <CountdownRing countdown={state.countdown} size={240} />
              </motion.div>
            ) : (
              <motion.div key="o" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}>
                <OBadge />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
      {phase === 'choose' && (
        <AnimatePresence>
          {countdownVisible && (
            <motion.div
              className="absolute"
              style={{ right: 210, top: 118, zIndex: 30 }}
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
            >
              <CountdownRing countdown={state.countdown} size={190} />
            </motion.div>
          )}
        </AnimatePresence>
      )}

      <BayongLayer phase={phase} round={round} />

      {/* decision captions */}
      <AnimatePresence>
        {isDecision && round.decision === 'pera' && sel !== null && (
          <motion.div
            className="absolute text-center font-display text-[40px] leading-tight text-gold-200"
            style={{ left: 1590 - 200, width: 400, top: 790, zIndex: 25 }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1 }}
          >
            Pero ano kaya ang laman ng Bayong #{sel + 1}?
          </motion.div>
        )}
        {isDecision && round.decision === 'bayong' && (
          <motion.div
            className="absolute left-0 right-0 text-center text-[40px] font-extrabold text-gold-100 text-glow-gold"
            style={{ top: 848, zIndex: 25 }}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1.4 }}
          >
            {round.offer ? (
              <>
                Tinanggihan ang <Amount value={round.offer} /> para sa misteryosong premyo!
              </>
            ) : (
              'Itinaya ang lahat sa bayong!'
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {round.reveal?.kind === 'quick' && <QuickReveal key={round.reveal.seq} reveal={round.reveal} />}
      </AnimatePresence>
    </motion.div>
  );
}
