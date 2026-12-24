import { motion } from 'framer-motion';
import GoldText from '../../components/GoldText';
import { Spotlight } from '../parts';

const LEAD = 'ANG SUSUNOD NA SUSUBOK NG KANYANG SWERTE...';

export const INTRO_NAME_DELAY = 2.9;

export default function Intro({ name, number }: { name: string; number: number }) {
  const upper = name.toUpperCase() + '!';
  const size = Math.min(220, 1450 / Math.max(4, upper.length * 0.58));
  return (
    <motion.div
      className="absolute inset-0"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, y: -40 }}
      transition={{ duration: 0.6 }}
    >
      <Spotlight x={960} floorY={900} width={1100} />

      <div className="absolute left-0 right-0 flex justify-center" style={{ top: 300 }}>
        <div className="font-display text-[60px] tracking-wide text-white text-glow-white">
          {LEAD.split('').map((ch, i) => (
            <motion.span
              key={i}
              className="inline-block"
              initial={{ opacity: 0, y: 20, filter: 'blur(8px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              transition={{ delay: 0.9 + i * 0.035, duration: 0.35 }}
            >
              {ch === ' ' ? '\u00A0' : ch}
            </motion.span>
          ))}
        </div>
      </div>

      {/* burst behind the name */}
      <motion.div
        className="absolute rounded-full"
        style={{
          left: 960 - 700,
          top: 600 - 700,
          width: 1400,
          height: 1400,
          background:
            'repeating-conic-gradient(from 0deg, rgba(255,214,90,0.35) 0deg 5deg, rgba(255,214,90,0) 5deg 15deg)',
          maskImage: 'radial-gradient(circle, black 10%, transparent 60%)',
          WebkitMaskImage: 'radial-gradient(circle, black 10%, transparent 60%)',
        }}
        initial={{ scale: 0, opacity: 0, rotate: 0 }}
        animate={{ scale: 1, opacity: 1, rotate: 90 }}
        transition={{ delay: INTRO_NAME_DELAY, duration: 8, ease: 'easeOut', opacity: { delay: INTRO_NAME_DELAY, duration: 0.4 }, scale: { delay: INTRO_NAME_DELAY, duration: 0.6 } }}
      />

      <motion.div
        className="absolute left-0 right-0 text-center text-[40px] font-extrabold tracking-[0.5em] text-gold-300"
        style={{ top: 440 }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: INTRO_NAME_DELAY + 0.4 }}
      >
        KALAHOK #{number}
      </motion.div>

      <motion.div
        className="absolute left-0 right-0 flex justify-center"
        style={{ top: 520 }}
        initial={{ scale: 3.2, opacity: 0, filter: 'blur(20px)' }}
        animate={{ scale: 1, opacity: 1, filter: 'blur(0px)' }}
        transition={{ delay: INTRO_NAME_DELAY, type: 'spring', stiffness: 140, damping: 13 }}
      >
        <motion.div
          animate={{ rotate: [0, -1.5, 1.5, 0], scale: [1, 1.03, 1] }}
          transition={{ delay: INTRO_NAME_DELAY + 1, duration: 2.4, repeat: Infinity }}
        >
          <GoldText size={size} depth={14}>
            {upper}
          </GoldText>
        </motion.div>
      </motion.div>

      <motion.div
        className="absolute left-0 right-0 text-center font-script text-[64px] font-bold text-white/90"
        style={{ top: 800, textShadow: '0 0 18px rgba(255,214,90,0.7)' }}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: INTRO_NAME_DELAY + 1.2, duration: 0.8 }}
      >
        Palakpakan natin!
      </motion.div>
    </motion.div>
  );
}
