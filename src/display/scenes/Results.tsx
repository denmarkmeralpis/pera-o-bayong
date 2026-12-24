import { motion } from 'framer-motion';
import { CATEGORY_META } from '../../../shared/constants';
import type { PublicRound } from '../../../shared/types';
import Bayong from '../../components/Bayong';
import GoldText from '../../components/GoldText';
import PrizeArt from '../../components/PrizeArt';
import { Amount, PesoSign, PesoText } from '../../components/Peso';
import { TONE_COLORS } from './QuickReveal';

function Row({ label, children, delay }: { label: string; children: React.ReactNode; delay: number }) {
  return (
    <motion.div
      className="flex items-center justify-between gap-6 border-b border-gold-300/20 py-[14px]"
      initial={{ opacity: 0, x: -40 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay }}
    >
      <span className="text-[30px] font-extrabold uppercase tracking-[0.12em] text-gold-200/90">{label}</span>
      <span className="text-right font-display text-[46px] leading-none text-white">{children}</span>
    </motion.div>
  );
}

export default function Results({ round }: { round: PublicRound }) {
  const outcome = round.outcome;
  const sel = round.selected ?? 0;
  const prize = round.slots[sel]?.prize;
  const reaction = outcome?.reaction;
  const tone = reaction ? TONE_COLORS[reaction.tone] : TONE_COLORS.neutral;
  const isPera = outcome?.decision === 'pera';
  const nameSize = Math.min(110, 1300 / Math.max(4, round.contestant.length * 0.6));

  return (
    <motion.div
      className="absolute inset-0"
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.7 }}
    >
      <div className="absolute left-0 right-0 text-center text-[34px] font-extrabold tracking-[0.5em] text-gold-300" style={{ top: 128 }}>
        ANG RESULTA
      </div>
      <motion.div
        className="absolute left-0 right-0 flex justify-center"
        style={{ top: 172 }}
        initial={{ scale: 0.4, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 120, damping: 12, delay: 0.2 }}
      >
        <GoldText size={nameSize} depth={10}>
          {round.contestant.toUpperCase()}
        </GoldText>
      </motion.div>

      {/* summary card */}
      {reaction && (
        <div className="absolute left-0 right-0 flex justify-center" style={{ top: 296, zIndex: 5 }}>
          <motion.div
            className="font-display"
            style={{
              fontSize: 42,
              padding: '6px 30px',
              color: tone.text,
              background: 'linear-gradient(180deg,#2e0308,#1c0104)',
              border: '4px solid #f5c542',
              borderRadius: 18,
              textShadow: `0 0 20px ${tone.glow}`,
            }}
            initial={{ scale: 0, rotate: 12 }}
            animate={{ scale: 1, rotate: -2 }}
            transition={{ delay: 2.1, type: 'spring' }}
          >
            {reaction.headline}
          </motion.div>
        </div>
      )}

      <div className="absolute flex gap-10 rounded-[36px] panel-glass px-12 py-7" style={{ left: 250, width: 1420, top: 380, height: 490 }}>
        <div className="absolute inset-0 rounded-[36px]" style={{ border: '5px solid #f5c542' }} />
        <div className="relative flex-1">
          <Row label="Napiling bayong" delay={0.5}>
            #{sel + 1}
          </Row>
          <Row label="Huling alok" delay={0.7}>
            {round.offer !== null ? <Amount value={round.offer} /> : '—'}
          </Row>
          <Row label="Desisyon" delay={0.9}>
            <span
              className="rounded-2xl px-5 py-1"
              style={{ background: isPera ? '#0d6e44' : '#b3152b', border: '3px solid #f5c542' }}
            >
              {isPera ? 'PERA' : 'BAYONG'}
            </span>
          </Row>
          <Row label="Laman ng bayong" delay={1.1}>
            {prize ? (
              <span className="flex items-center gap-3">
                <PrizeArt image={prize.image} category={prize.category} size={56} />
                {prize.name}
              </span>
            ) : (
              '—'
            )}
          </Row>
          <Row label="Halaga ng laman" delay={1.3}>
            {prize ? <Amount value={prize.value} /> : '—'}
          </Row>
        </div>

        <motion.div
          className="relative flex w-[440px] flex-col items-center justify-center rounded-[28px] px-6 text-center"
          style={{ background: 'radial-gradient(circle at 50% 30%, rgba(255,214,90,0.3), rgba(0,0,0,0.25) 70%)', border: '3px solid rgba(255,220,140,0.5)' }}
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 1.6, type: 'spring', stiffness: 120, damping: 12 }}
        >
          <div className="text-[24px] font-extrabold uppercase tracking-[0.25em] text-gold-200">Napanalunan</div>
          <div className="my-2">
            {isPera ? (
              <div
                className="flex h-[150px] w-[150px] items-center justify-center rounded-full font-display text-[96px]"
                style={{
                  color: '#7d5606',
                  background: 'radial-gradient(circle at 35% 30%, #fffbe0, #ffd968 35%, #e0a91b 70%, #9b6a06)',
                  boxShadow: 'inset 0 0 0 8px #b5800d, 0 12px 30px rgba(0,0,0,0.45)',
                }}
              >
                <PesoSign />
              </div>
            ) : prize ? (
              <PrizeArt image={prize.image} category={prize.category} size={150} />
            ) : null}
          </div>
          <div
            className="font-display leading-[1.05] text-white"
            style={{ fontSize: outcome && outcome.wonLabel.length > 16 ? 40 : 48 }}
          >
            {outcome ? <PesoText text={outcome.wonLabel} /> : '—'}
          </div>
          <div className="mt-1 font-display text-[68px] leading-none gold-fill-anim">{outcome ? <Amount value={outcome.wonValue} gold /> : '—'}</div>
          {!isPera && prize && (
            <div
              className="mt-3 rounded-full px-4 py-1 text-[22px] font-extrabold uppercase"
              style={{ background: CATEGORY_META[prize.category].color, color: CATEGORY_META[prize.category].text }}
            >
              {CATEGORY_META[prize.category].label}
            </div>
          )}
        </motion.div>

      </div>

      {/* all bayongs */}
      <div className="absolute left-0 right-0 flex items-end justify-center gap-4" style={{ top: 890 }}>
        {round.slots.map((slot, i) => (
          <motion.div
            key={i}
            className="relative flex flex-col items-center"
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 2.3 + i * 0.08 }}
          >
            {slot.prize ? (
              <div
                className="flex flex-col items-center rounded-2xl px-2 py-1"
                style={{
                  width: 140,
                  background: i === sel ? 'rgba(255,214,90,0.25)' : 'rgba(0,0,0,0.3)',
                  border: i === sel ? '3px solid #ffe27a' : '2px solid rgba(255,220,140,0.35)',
                }}
              >
                <div className="font-display text-[22px] text-gold-200">#{slot.number}</div>
                <PrizeArt image={slot.prize.image} category={slot.prize.category} size={70} />
                <div className="font-display text-[26px] leading-none text-white">
                  <Amount value={slot.prize.value} />
                </div>
              </div>
            ) : (
              <Bayong width={110} number={slot.number} variant={i} />
            )}
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
}
