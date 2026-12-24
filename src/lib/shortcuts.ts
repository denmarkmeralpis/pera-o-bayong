import { useEffect, useRef } from 'react';
import type { HostAction, Phase } from '../../shared/types';

/** The minimal game info shortcuts need — works with both host and public state. */
export interface ShortcutContext {
  phase: Phase;
  hasRound: boolean;
  locked: boolean;
  tentative: number | null;
  selected: number | null;
  slots: number;
  revealedSlots: boolean[];
  pendingDecision: 'pera' | 'bayong' | null;
  finalOffer: boolean;
  revealOpen: boolean;
  revealKind: 'full' | 'quick' | null;
  chosenRevealed: boolean;
  countdownRunning: boolean;
}

export interface ShortcutHandlers {
  send: (action: HostAction) => void;
  /** Ask the operator for a contestant name (new round). */
  askName: () => void;
  /** Ask the operator for a custom offer amount. */
  askOffer: () => void;
  toggleHelp: () => void;
  toggleFullscreen?: () => void;
}

export const SHORTCUT_HELP: [string, string][] = [
  ['Space / Enter', 'Next step (show bayongs → lock → offers → reveal → results)'],
  ['N', 'New / next contestant'],
  ['1 – 9, 0', 'Point at a bayong (choose phase) · 0 = #10'],
  ['Shift + 1 – 9, 0', 'Open another bayong (during offers)'],
  ['↑ / ↓', 'Offer +₱100 / −₱100'],
  ['Shift + ↑ / ↓', 'Offer +₱500 / −₱500'],
  ['Alt + ↑ / ↓', 'Offer +₱50 / −₱50'],
  ['O', 'Type a custom offer'],
  ['H', 'Toggle “Huling Alok” (final offer)'],
  ['P / B', 'Contestant picks PERA / BAYONG (asks for confirmation)'],
  ['Y / Esc', 'Confirm / cancel the decision'],
  ['T / Shift+T', 'Start-pause / reset the countdown'],
  ['V', 'Reveal the chosen bayong (or skip the animation)'],
  ['A', 'Reveal all bayongs'],
  ['R', 'Show results'],
  ['C · D · J · W · K · L', 'Confetti · Drumroll · Applause · Wah-wah · Shake · Lights'],
  ['Ctrl/⌘ + Z or U', 'Undo'],
  ['F', 'Fullscreen (TV display)'],
  ['?', 'Show / hide this help'],
];

function isTyping(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null;
  if (!t) return false;
  const tag = t.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t.isContentEditable;
}

function digitIndex(e: KeyboardEvent): number | null {
  const m = /^(Digit|Numpad)(\d)$/.exec(e.code);
  if (!m) return null;
  const d = Number(m[2]);
  return d === 0 ? 9 : d - 1;
}

/** Keyboard control of the whole show, for laptop-only operation. */
export function useShortcuts(ctx: ShortcutContext | null, handlers: ShortcutHandlers, enabled = true) {
  const ctxRef = useRef(ctx);
  const hRef = useRef(handlers);
  ctxRef.current = ctx;
  hRef.current = handlers;

  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e) || e.repeat) return;
      const c = ctxRef.current;
      const h = hRef.current;
      const key = e.key.toLowerCase();
      const send = h.send;

      if ((e.metaKey || e.ctrlKey) && key === 'z') {
        e.preventDefault();
        send({ type: 'undo' });
        return;
      }
      if (e.metaKey || e.ctrlKey) return;
      if (key === '?' || (e.shiftKey && e.code === 'Slash')) {
        h.toggleHelp();
        return;
      }
      if (key === 'f' && h.toggleFullscreen) {
        h.toggleFullscreen();
        return;
      }
      if (!c) return;

      const idx = digitIndex(e);
      if (idx !== null) {
        if (idx >= c.slots) return;
        if (e.shiftKey && c.phase === 'offer') {
          if (idx !== c.selected && !c.revealedSlots[idx]) send({ type: 'bayong:revealOther', index: idx });
        } else if (c.phase === 'choose' && !c.locked) {
          send({ type: 'bayong:point', index: c.tentative === idx ? null : idx });
        }
        return;
      }

      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        if (c.phase !== 'offer' && !(c.phase === 'choose' && c.locked)) return;
        e.preventDefault();
        const step = e.shiftKey ? 500 : e.altKey ? 50 : 100;
        send({ type: 'offer:adjust', delta: e.key === 'ArrowUp' ? step : -step });
        return;
      }

      switch (key) {
        case ' ':
        case 'enter': {
          e.preventDefault();
          if (c.phase === 'welcome' || c.phase === 'results') h.askName();
          else if (c.phase === 'intro') send({ type: 'phase:choose' });
          else if (c.phase === 'choose') {
            if (!c.locked && c.tentative !== null) send({ type: 'bayong:lock', index: c.tentative });
            else if (c.locked) send({ type: 'phase:offer' });
          } else if (c.phase === 'offer') {
            if (c.revealKind === 'quick' && c.revealOpen) send({ type: 'reveal:close' });
            else if (c.pendingDecision) send({ type: 'decision:confirm' });
          } else if (c.phase === 'decision') send({ type: 'reveal:chosen' });
          else if (c.phase === 'reveal') {
            if (!c.revealOpen) send({ type: 'reveal:skip' });
            else if (c.revealedSlots.some((r) => !r)) send({ type: 'reveal:all' });
            else send({ type: 'results:show' });
          }
          break;
        }
        case 'n':
          h.askName();
          break;
        case 'o':
          if (c.phase === 'offer' || (c.phase === 'choose' && c.locked)) h.askOffer();
          break;
        case 'h':
          if (c.phase === 'offer') send({ type: 'offer:final', value: !c.finalOffer });
          break;
        case 'p':
          if (c.phase === 'offer') send({ type: 'decision:propose', choice: 'pera' });
          break;
        case 'b':
          if (c.phase === 'offer') send({ type: 'decision:propose', choice: 'bayong' });
          break;
        case 'y':
          if (c.pendingDecision) send({ type: 'decision:confirm' });
          break;
        case 'escape':
          if (c.pendingDecision) send({ type: 'decision:cancel' });
          else if (c.revealKind === 'quick' && c.revealOpen) send({ type: 'reveal:close' });
          break;
        case 't':
          if (e.shiftKey) send({ type: 'countdown:reset' });
          else send({ type: c.countdownRunning ? 'countdown:pause' : 'countdown:start' });
          break;
        case 'v':
          if (c.phase === 'decision') send({ type: 'reveal:chosen' });
          else if (c.phase === 'reveal' && !c.revealOpen) send({ type: 'reveal:skip' });
          break;
        case 'a':
          if ((c.phase === 'reveal' || c.phase === 'results') && c.chosenRevealed) send({ type: 'reveal:all' });
          break;
        case 'r':
          if (c.phase === 'reveal' && c.chosenRevealed) send({ type: 'results:show' });
          break;
        case 'u':
          send({ type: 'undo' });
          break;
        case 'c':
          send({ type: 'fx', fx: 'confetti' });
          break;
        case 'd':
          send({ type: 'fx', fx: 'drumroll' });
          break;
        case 'j':
          send({ type: 'fx', fx: 'applause' });
          break;
        case 'w':
          send({ type: 'fx', fx: 'sad' });
          break;
        case 'k':
          send({ type: 'fx', fx: 'shake' });
          break;
        case 'l':
          send({ type: 'fx', fx: 'lights' });
          break;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled]);
}
