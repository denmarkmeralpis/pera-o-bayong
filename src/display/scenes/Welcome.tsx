import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import Bayong from '../../components/Bayong';
import GoldText from '../../components/GoldText';

interface JoinInfo {
  hostUrl: string;
  hostQr: string;
}

function JoinCard({ code }: { code: string }) {
  const [info, setInfo] = useState<JoinInfo | null>(null);
  useEffect(() => {
    fetch(`/api/join/${code}`)
      .then((r) => r.json())
      .then(setInfo)
      .catch(() => setInfo(null));
  }, [code]);
  if (!info) return null;
  return (
    <motion.div
      className="absolute flex items-center gap-5 rounded-3xl gold-border p-4"
      style={{ right: 210, bottom: 40, zIndex: 40 }}
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ delay: 1.2 }}
    >
      <img src={info.hostQr} alt="" className="h-[150px] w-[150px] rounded-xl" />
      <div className="max-w-[300px] pr-2">
        <div className="font-display text-[30px] leading-tight text-gold-300">HOST CONTROLLER</div>
        <div className="mt-1 text-[18px] font-semibold text-white/85">I-scan gamit ang phone ng host</div>
        <div className="mt-2 break-all font-mono text-[17px] text-white/70">{info.hostUrl}</div>
        <div className="mt-1 text-[18px] text-white/85">
          Code: <b className="font-mono text-[26px] tracking-[0.2em] text-gold-200">{code}</b>
        </div>
      </div>
    </motion.div>
  );
}

export default function Welcome({
  code,
  eventTitle,
  familyName,
  showJoin,
}: {
  code: string;
  eventTitle: string;
  familyName: string;
  showJoin: boolean;
}) {
  return (
    <motion.div
      className="absolute inset-0"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.05 }}
      transition={{ duration: 0.8 }}
    >
      {familyName && (
        <motion.div
          className="absolute left-0 right-0 flex items-center justify-center gap-5"
          style={{ top: 200 }}
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.8 }}
        >
          <span className="text-[34px] text-gold-300">✦</span>
          <span className="text-[34px] font-extrabold uppercase tracking-[0.35em] text-gold-100 text-glow-gold">
            {familyName} presents
          </span>
          <span className="text-[34px] text-gold-300">✦</span>
        </motion.div>
      )}

      <motion.div
        className="absolute left-0 right-0 flex justify-center"
        style={{ top: 270 }}
        initial={{ scale: 0.3, opacity: 0, rotate: -6 }}
        animate={{ scale: 1, opacity: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 90, damping: 11, delay: 0.5 }}
      >
        <motion.div animate={{ y: [0, -10, 0] }} transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}>
          <GoldText size={200} depth={14}>
            PERA O BAYONG?
          </GoldText>
        </motion.div>
      </motion.div>

      <motion.div
        className="absolute left-0 right-0 text-center font-script font-bold text-white"
        style={{ top: 500, fontSize: 96, textShadow: '0 0 24px rgba(255,214,90,0.8), 0 6px 0 rgba(74,6,16,0.9)' }}
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.1, duration: 0.9 }}
      >
        {eventTitle}
      </motion.div>

      {/* Bayong trio */}
      <div className="absolute left-0 right-0 flex items-end justify-center gap-24" style={{ top: 650 }}>
        {[1, 2, 3].map((n, i) => (
          <motion.div
            key={n}
            initial={{ y: 300, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 80, damping: 12, delay: 1.4 + i * 0.18 }}
          >
            <motion.div
              animate={{ y: [0, -18, 0], rotate: [-2, 2, -2] }}
              transition={{ duration: 3 + i * 0.4, repeat: Infinity, ease: 'easeInOut', delay: i * 0.5 }}
            >
              <Bayong width={i === 1 ? 250 : 210} number={n} variant={i} glow={i === 1} />
            </motion.div>
          </motion.div>
        ))}
      </div>

      <motion.div
        className="absolute left-0 right-0 text-center text-[30px] font-bold tracking-[0.2em] text-gold-200/90"
        style={{ bottom: 34 }}
        initial={{ opacity: 0 }}
        animate={{ opacity: [0.5, 1, 0.5] }}
        transition={{ delay: 2.2, duration: 3, repeat: Infinity }}
      >
        MALIGAYANG PASKO AT MANIGONG BAGONG TAON!
      </motion.div>

      {showJoin && <JoinCard code={code} />}
    </motion.div>
  );
}
