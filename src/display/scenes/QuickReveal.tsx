import { AnimatePresence, motion } from 'framer-motion';
import type { PublicReveal, Tone } from '../../../shared/types';
import Bayong from '../../components/Bayong';
import PrizeArt from '../../components/PrizeArt';
import { Amount } from '../../components/Peso';
import { Spotlight } from '../parts';

export const TONE_COLORS: Record<Tone, { text: string; glow: string }> = {
  jackpot: { text: '#ffe27a', glow: 'rgba(255,214,90,0.95)' },
  celebrate: { text: '#7dffb5', glow: 'rgba(43,255,138,0.8)' },
  relief: { text: '#7dffb5', glow: 'rgba(43,255,138,0.8)' },
  funny: { text: '#ff9bf2', glow: 'rgba(232,121,249,0.85)' },
  regret: { text: '#ff8a96', glow: 'rgba(255,59,79,0.9)' },
  neutral: { text: '#ffffff', glow: 'rgba(255,255,255,0.7)' },
  shock: { text: '#ff8a96', glow: 'rgba(255,59,79,0.9)' },
};

/** Opening one of the other (unselected) bayongs during negotiation. */
export default function QuickReveal({ reveal }: { reveal: PublicReveal }) {
  const open = reveal.stage === 'open';
  const prize = open ? reveal.prize : null;
  const tone = reveal.reaction ? TONE_COLORS[reveal.reaction.tone] : TONE_COLORS.neutral;

  return (
    <motion.div className="absolute inset-0" style={{ zIndex: 50 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }}>
      <div className="absolute inset-0 bg-black/80" />
      <Spotlight x={960} floorY={1000} width={900} />

      <AnimatePresence mode="wait">
        {!open ? (
          <motion.div
            key="title"
            className="absolute left-0 right-0 text-center font-display text-[76px] text-gold-200 text-glow-gold"
            style={{ top: 130 }}
            initial={{ opacity: 0, y: -40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -40 }}
          >
            BUBUKSAN ANG BAYONG #{reveal.index + 1}!
          </motion.div>
        ) : (
          reveal.reaction && (
            <motion.div
              key="reaction"
              className="absolute left-0 right-0 text-center font-display text-[120px] leading-none"
              style={{ top: 100, color: tone.text, textShadow: `0 0 40px ${tone.glow}, 0 8px 0 rgba(0,0,0,0.6)` }}
              initial={{ scale: 0, rotate: -10 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 200, damping: 12, delay: 0.5 }}
            >
              {reveal.reaction.headline}
            </motion.div>
          )
        )}
      </AnimatePresence>

      {/* the bayong */}
      <motion.div
        className="absolute left-0 top-0"
        style={{ width: 300, height: 360 }}
        initial={{ x: 810, y: 900, scale: 0.4, opacity: 0 }}
        animate={open ? { x: 810, y: 720, scale: 0.62, opacity: 1 } : { x: 810, y: 440, scale: 1.25, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 80, damping: 15 }}
      >
        <motion.div
          animate={
            reveal.stage === 'shake'
              ? { rotate: [0, -6, 6, -8, 8, -4, 4, 0], x: [0, -6, 6, -8, 8, 0] }
              : { rotate: 0, x: 0 }
          }
          transition={reveal.stage === 'shake' ? { duration: 0.45, repeat: Infinity } : { duration: 0.2 }}
        >
          <Bayong number={reveal.index + 1} variant={reveal.index} open={open} glow={reveal.stage === 'shake' || open} />
        </motion.div>
      </motion.div>

      {/* the prize */}
      <AnimatePresence>
        {prize && (
          <motion.div
            key="prize"
            className="absolute left-0 right-0 flex flex-col items-center"
            style={{ top: 230 }}
            initial={{ y: 380, scale: 0.2, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 110, damping: 13 }}
          >
            <PrizeArt image={prize.image} category={prize.category} size={300} />
            <div className="mt-2 max-w-[1300px] text-center font-display text-[64px] leading-tight text-white text-glow-white">{prize.name}</div>
            <div className="font-display text-[92px] leading-none gold-fill" style={{ filter: 'drop-shadow(0 5px 0 #4a0610)' }}>
              <Amount value={prize.value} gold />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
