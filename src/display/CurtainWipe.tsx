import { motion } from 'framer-motion';

const VELVET =
  'repeating-linear-gradient(90deg, #4a0610 0px, #8f0f20 24px, #c01a31 40px, #8f0f20 56px, #4a0610 80px)';

/** Stage curtains close and re-open between contestants. */
export default function CurtainWipe() {
  const t = { duration: 1.6, times: [0, 0.32, 0.55, 1], ease: 'easeInOut' as const };
  return (
    <div className="pointer-events-none absolute inset-0" style={{ zIndex: 80 }}>
      <motion.div
        className="absolute top-0 h-full"
        style={{ left: 0, width: 980, background: VELVET, boxShadow: '20px 0 40px rgba(0,0,0,0.6)', borderRight: '8px solid #f5c542' }}
        initial={{ x: -1000 }}
        animate={{ x: [-1000, 0, 0, -1000] }}
        transition={t}
      />
      <motion.div
        className="absolute top-0 h-full"
        style={{ right: 0, width: 980, background: VELVET, boxShadow: '-20px 0 40px rgba(0,0,0,0.6)', borderLeft: '8px solid #f5c542' }}
        initial={{ x: 1000 }}
        animate={{ x: [1000, 0, 0, 1000] }}
        transition={t}
      />
      <motion.div
        className="absolute flex items-center justify-center rounded-full font-display"
        style={{
          left: 960 - 110,
          top: 540 - 110,
          width: 220,
          height: 220,
          fontSize: 120,
          color: '#5c0612',
          background: 'radial-gradient(circle at 35% 30%, #fff6cf, #f5c542 50%, #a87308)',
          boxShadow: '0 0 60px rgba(255,214,90,0.8)',
        }}
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: [0, 1, 1, 0], opacity: [0, 1, 1, 0], rotate: [0, 0, 20, 90] }}
        transition={t}
      >
        ★
      </motion.div>
    </div>
  );
}
