import { useEffect, useRef } from 'react';
import { FULL_REVEAL_STAGES, QUICK_REVEAL_STAGES } from '../../shared/constants';
import type { FxEvent, PublicReveal, PublicState, Tone } from '../../shared/types';
import { fxBus } from '../lib/bus';
import { sound } from '../lib/sound';
import { INTRO_NAME_DELAY } from './scenes/Intro';

const msOf = (stages: [string, number][], name: string) => stages.find(([s]) => s === name)?.[1] ?? 0;

function celebrate(tone: Tone) {
  switch (tone) {
    case 'jackpot':
      sound.play('jackpot');
      fxBus.emit({ type: 'confetti', power: 1.6 });
      fxBus.emit({ type: 'fireworks', seconds: 4 });
      fxBus.emit({ type: 'coins', count: 40 });
      fxBus.emit({ type: 'lights', ms: 4000 });
      break;
    case 'celebrate':
    case 'relief':
      sound.play('celebrate');
      fxBus.emit({ type: 'confetti', power: 1 });
      fxBus.emit({ type: 'lights', ms: 2000 });
      break;
    case 'funny':
      sound.play('funny');
      fxBus.emit({ type: 'emoji', emojis: ['😂', '🤣', '😅', '🎄', '🥚'] });
      break;
    case 'regret':
      sound.play('regret');
      fxBus.emit({ type: 'emoji', emojis: ['😭', '😩', '💸', '🥲'] });
      break;
    case 'shock':
      sound.play('final');
      fxBus.emit({ type: 'shake' });
      break;
    case 'neutral':
    default:
      sound.play('applause', { duration: 2.2 });
      fxBus.emit({ type: 'confetti', power: 0.5 });
  }
}

/** Host-triggered effects from the controller. */
export function playHostFx(fx: FxEvent) {
  switch (fx.type) {
    case 'confetti':
      fxBus.emit({ type: 'confetti', power: 1.2 });
      sound.play('horn');
      break;
    case 'fireworks':
      fxBus.emit({ type: 'fireworks', seconds: 4 });
      sound.play('celebrate');
      break;
    case 'drumroll':
      sound.play('drumroll', { duration: 4 });
      break;
    case 'applause':
      sound.play('applause', { duration: 3.5 });
      break;
    case 'sad':
      sound.play('funny');
      fxBus.emit({ type: 'emoji', emojis: ['😂', '🤣', '😅', '🥲'] });
      break;
    case 'shake':
      fxBus.emit({ type: 'shake' });
      sound.play('count');
      break;
    case 'lights':
      fxBus.emit({ type: 'lights', ms: 3000 });
      sound.play('jingle');
      break;
    case 'spotlight':
      fxBus.emit({ type: 'spotlight' });
      sound.play('whoosh');
      break;
    case 'coins':
      fxBus.emit({ type: 'coins', count: 36 });
      sound.play('offer');
      break;
    case 'horn':
      sound.play('horn');
      break;
    case 'sound':
      if (fx.sound) sound.play(fx.sound, { duration: 3 });
      break;
  }
}

/**
 * Watches state transitions and plays the matching sounds & effects, so every
 * moment of the show has audio-visual punctuation without the host thinking about it.
 */
export function useDirector(state: PublicState | null) {
  const prevRef = useRef<PublicState | null>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  useEffect(() => {
    const prev = prevRef.current;
    prevRef.current = state;
    if (!state || !prev) return; // never fire effects for the initial snapshot
    if (timers.current.length > 200) timers.current = timers.current.slice(-50);
    const later = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
    const r = state.round;
    const pr = prev.round;

    // ---- phase transitions ----
    if (state.phase !== prev.phase || r?.id !== pr?.id) {
      switch (state.phase) {
        case 'welcome':
          sound.stopAll();
          sound.play('jingle');
          break;
        case 'intro':
          sound.play('whoosh');
          later(INTRO_NAME_DELAY * 1000 - 380, () => {
            sound.play('intro');
            fxBus.emit({ type: 'lights', ms: 2500 });
          });
          later(INTRO_NAME_DELAY * 1000 + 300, () => {
            fxBus.emit({ type: 'confetti', power: 0.8 });
            sound.play('applause', { duration: 3 });
          });
          break;
        case 'choose':
          sound.play('whoosh');
          break;
        case 'offer':
          if (prev.phase === 'choose') sound.play('whoosh');
          break;
        case 'decision':
          sound.play('select');
          if (r?.decision === 'pera') {
            fxBus.emit({ type: 'coins', count: 30 });
            later(500, () => sound.play('offer'));
          } else {
            later(1100, () => sound.play('whoosh'));
            later(1500, () => sound.play('heartbeat'));
          }
          break;
        case 'results':
          sound.play('applause', { duration: 3 });
          fxBus.emit({ type: 'confetti', power: 0.7 });
          break;
      }
    }

    // countdown buzzer
    const c = state.countdown;
    const pc = prev.countdown;
    if (pc.running && !c.running && c.remainingMs <= 0 && c.seq !== pc.seq) {
      sound.play('buzzer');
      fxBus.emit({ type: 'shake' });
    }

    if (!r || !pr || r.id !== pr.id) return;

    if (r.tentative !== null && r.tentative !== pr.tentative) sound.play('point');
    if (r.locked && !pr.locked) {
      sound.play('select');
      fxBus.emit({ type: 'lights', ms: 1500 });
    }
    if (r.offerSeq > pr.offerSeq && r.offer !== null) {
      const up = r.offerPrev === null || r.offer >= r.offerPrev;
      sound.play(up ? 'offer' : 'offerDown');
      if (up) fxBus.emit({ type: 'coins', count: 22 });
    }
    if (r.finalOffer && !pr.finalOffer) {
      sound.play('final');
      fxBus.emit({ type: 'lights', ms: 2500 });
      later(620, () => fxBus.emit({ type: 'shake' }));
    }
    if (r.pendingDecision && r.pendingDecision !== pr.pendingDecision) sound.play('heartbeat');

    // ---- reveal choreography ----
    const rv = r.reveal;
    const prv = pr.reveal;
    if (rv && (!prv || prv.seq !== rv.seq || prv.stage !== rv.stage)) onStage(rv, prv && prv.seq === rv.seq ? prv : null);
    if (r.revealAllAt && !pr.revealAllAt) {
      sound.play('whoosh');
      const newly = r.slots.filter((s) => s.revealed && !pr.slots[s.number - 1]?.revealed).length;
      for (let i = 0; i < newly; i++) later(400 + i * 700, () => sound.play('point'));
      later(400 + newly * 700, () => sound.play('applause', { duration: 2.5 }));
    }

    function onStage(cur: PublicReveal, before: PublicReveal | null) {
      if (cur.kind === 'full') {
        switch (cur.stage) {
          case 'darken':
            sound.play('whoosh');
            break;
          case 'spotlight':
            sound.play('count');
            break;
          case 'shake':
            sound.play('drumroll', {
              duration: (msOf(FULL_REVEAL_STAGES, 'shake') + msOf(FULL_REVEAL_STAGES, 'glow')) / 1000,
            });
            break;
          case 'glow':
            break;
          case 'count3':
          case 'count2':
          case 'count1':
            sound.play('count');
            break;
          case 'open':
            sound.stop('drumroll');
            sound.play('reveal');
            fxBus.emit({ type: 'flash' });
            if (cur.reaction) {
              const tone = cur.reaction.tone;
              later(1500, () => celebrate(tone));
            }
            break;
        }
      } else {
        switch (cur.stage) {
          case 'focus':
            sound.play('whoosh');
            break;
          case 'shake':
            sound.play('drumroll', { duration: msOf(QUICK_REVEAL_STAGES, 'shake') / 1000 });
            break;
          case 'open':
            sound.stop('drumroll');
            sound.play('reveal');
            fxBus.emit({ type: 'flash', color: '#fff2c4' });
            if (cur.reaction?.tone === 'shock') later(600, () => celebrate('shock'));
            else if (cur.reaction?.tone === 'relief') later(600, () => sound.play('applause', { duration: 2 }));
            break;
        }
      }
      void before;
    }
  }, [state]);
}
