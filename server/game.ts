import crypto from 'node:crypto';
import {
  CATEGORIES,
  FULL_REVEAL_STAGES,
  MAX_BAYONGS,
  MAX_OFFER,
  QUICK_REVEAL_HOLD_MS,
  QUICK_REVEAL_STAGES,
  REACTIONS,
  clampBayongCount,
  peso,
} from '../shared/constants';
import {
  FX_TYPES,
  SOUND_KEYS,
  type ActionResult,
  type Decision,
  type FxEvent,
  type GameState,
  type HistoryEntry,
  type HostAction,
  type Outcome,
  type PersistedState,
  type Prize,
  type Reaction,
  type RevealKind,
  type RevealStage,
  type Round,
  type Settings,
  type SoundKey,
} from '../shared/types';
import { freshGame, newId, samplePrizes } from './persistence';

class GameError extends Error {}

type Snapshot = Pick<GameState, 'phase' | 'round' | 'history' | 'roundCounter'>;

const UNDO_LIMIT = 60;

function randomInt(max: number) {
  return crypto.randomInt(max);
}

function shuffle<T>(items: T[]): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pick<T>(items: readonly T[]): T {
  return items[randomInt(items.length)];
}

function cleanText(value: unknown, max: number): string {
  return String(value ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function toInt(value: unknown, min: number, max: number, label: string): number {
  const n = typeof value === 'number' ? value : Number(String(value).replace(/[,₱\s]/g, ''));
  if (!Number.isFinite(n)) throw new GameError(`${label} must be a number.`);
  const r = Math.round(n);
  if (r < min || r > max) throw new GameError(`${label} must be between ${min.toLocaleString()} and ${max.toLocaleString()}.`);
  return r;
}

function validUrl(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null;
  const s = String(value);
  if (!/^\/(uploads|prizes)\/[\w.\-]+$/.test(s)) throw new GameError('Invalid image or sound file.');
  return s;
}

export interface EngineHooks {
  onSave: (state: PersistedState) => void;
  onChange: () => void;
  onFx: (fx: FxEvent) => void;
}

export class GameEngine {
  state: PersistedState;
  private hooks: EngineHooks;
  private undoStack: { label: string; snap: Snapshot }[] = [];
  private revealTimer: NodeJS.Timeout | null = null;
  private countdownTimer: NodeJS.Timeout | null = null;

  constructor(state: PersistedState, hooks: EngineHooks) {
    this.state = state;
    this.hooks = hooks;
    this.resumeTimers();
  }

  get game() {
    return this.state.game;
  }

  get settings() {
    return this.state.settings;
  }

  get undoInfo() {
    const top = this.undoStack[this.undoStack.length - 1];
    return { available: !!top, label: top?.label ?? null, depth: this.undoStack.length };
  }

  /** Stops all timers. Call when the game is deleted. */
  dispose() {
    this.clearRevealTimer();
    this.clearCountdownTimer();
  }

  // ------------------------------------------------------------------
  // Dispatch
  // ------------------------------------------------------------------

  dispatch(action: HostAction): ActionResult {
    try {
      if (!action || typeof action !== 'object' || typeof action.type !== 'string') {
        throw new GameError('Invalid action.');
      }
      const changed = this.handle(action);
      if (changed !== false) this.commit();
      return { ok: true };
    } catch (err) {
      if (err instanceof GameError) return { ok: false, error: err.message };
      console.error('Action failed:', action?.type, err);
      return { ok: false, error: 'Something went wrong on the server.' };
    }
  }

  private commit() {
    this.hooks.onSave(this.state);
    this.hooks.onChange();
  }

  private checkpoint(label: string) {
    const g = this.game;
    this.undoStack.push({
      label,
      snap: structuredClone({ phase: g.phase, round: g.round, history: g.history, roundCounter: g.roundCounter }),
    });
    if (this.undoStack.length > UNDO_LIMIT) this.undoStack.shift();
  }

  private requireRound(): Round {
    const r = this.game.round;
    if (!r) throw new GameError('There is no active contestant. Start a new round first.');
    return r;
  }

  private requirePhase(...phases: GameState['phase'][]) {
    if (!phases.includes(this.game.phase)) {
      throw new GameError(`That action isn't available right now (current phase: ${this.game.phase}).`);
    }
  }

  private requireNoRevealRunning(round: Round) {
    if (round.reveal && round.reveal.stage !== 'open') {
      throw new GameError('Please wait for the reveal animation to finish.');
    }
  }

  /** Returns false when nothing changed (skips save/broadcast). */
  private handle(action: HostAction): boolean | void {
    const g = this.game;
    switch (action.type) {
      // ---------------- Rounds ----------------
      case 'round:new': {
        const name = cleanText(action.contestant, 40) || `Kalahok #${g.roundCounter + 1}`;
        const prizes = this.assignPrizes();
        this.checkpoint(`New contestant: ${name}`);
        this.clearRevealTimer();
        g.roundCounter += 1;
        g.round = this.makeRound(name, g.roundCounter, prizes);
        g.phase = 'intro';
        this.resetCountdown();
        return;
      }
      case 'round:rename': {
        const r = this.requireRound();
        const name = cleanText(action.contestant, 40);
        if (!name) throw new GameError('Please enter a name.');
        this.checkpoint('Rename contestant');
        r.contestant = name;
        for (const h of g.history) if (h.roundId === r.id) h.contestant = name;
        return;
      }
      case 'round:reset': {
        const r = this.requireRound();
        const prizes = this.assignPrizes();
        this.checkpoint(`Reset round for ${r.contestant}`);
        this.clearRevealTimer();
        g.history = g.history.filter((h) => h.roundId !== r.id);
        g.round = this.makeRound(r.contestant, r.number, prizes);
        g.phase = 'choose';
        this.resetCountdown();
        return;
      }
      case 'game:title': {
        this.checkpoint('Back to title screen');
        this.clearRevealTimer();
        g.round = null;
        g.phase = 'welcome';
        this.resetCountdown();
        return;
      }
      case 'game:reset': {
        this.checkpoint('Reset entire game');
        this.clearRevealTimer();
        this.clearCountdownTimer();
        const fresh = freshGame(this.settings.countdownSeconds);
        g.phase = fresh.phase;
        g.round = null;
        g.history = [];
        g.roundCounter = 0;
        g.countdown = { ...fresh.countdown, seq: g.countdown.seq + 1 };
        return;
      }

      // ---------------- Phase navigation ----------------
      case 'phase:choose': {
        this.requireRound();
        this.requirePhase('intro');
        this.checkpoint('Show the bayongs');
        g.phase = 'choose';
        return;
      }
      case 'phase:offer': {
        const r = this.requireRound();
        this.requirePhase('choose');
        if (!r.locked) throw new GameError('Lock the contestant’s bayong first.');
        this.checkpoint('Start negotiation');
        g.phase = 'offer';
        return;
      }

      // ---------------- Bayong selection ----------------
      case 'bayong:point': {
        const r = this.requireRound();
        this.requirePhase('choose');
        if (r.locked) throw new GameError('The selection is already locked.');
        const idx = action.index === null ? null : this.validIndex(r, action.index);
        if (r.tentative === idx) return false;
        r.tentative = idx;
        return;
      }
      case 'bayong:lock': {
        const r = this.requireRound();
        this.requirePhase('choose');
        if (r.locked) throw new GameError('The selection is already locked.');
        const idx = this.validIndex(r, action.index);
        this.checkpoint(`Lock Bayong #${idx + 1}`);
        r.selected = idx;
        r.locked = true;
        r.tentative = null;
        return;
      }
      case 'bayong:revealOther': {
        const r = this.requireRound();
        this.requirePhase('offer');
        const idx = this.validIndex(r, action.index);
        if (idx === r.selected) throw new GameError('You can’t reveal the contestant’s own bayong during negotiation.');
        if (r.slots[idx].revealed) throw new GameError(`Bayong #${idx + 1} is already open.`);
        if (r.pendingDecision) throw new GameError('Cancel the pending decision first.');
        this.requireNoRevealRunning(r);
        this.checkpoint(`Reveal Bayong #${idx + 1}`);
        this.startReveal(r, idx, 'quick');
        return;
      }
      case 'reveal:close': {
        const r = this.requireRound();
        if (!r.reveal || r.reveal.kind !== 'quick') return false;
        if (r.reveal.stage !== 'open') {
          // Never hide a prize the audience hasn't seen: finish the reveal instead.
          this.openReveal(r);
          this.scheduleReveal();
          return;
        }
        r.reveal = null;
        this.clearRevealTimer();
        return;
      }

      // ---------------- Offers ----------------
      case 'offer:set':
      case 'offer:adjust': {
        const r = this.requireRound();
        this.requirePhase('choose', 'offer');
        if (!r.locked) throw new GameError('Lock the contestant’s bayong before making an offer.');
        if (r.pendingDecision) throw new GameError('Cancel the pending decision before changing the offer.');
        const amount =
          action.type === 'offer:set'
            ? toInt(action.amount, 0, MAX_OFFER, 'Offer')
            : Math.min(MAX_OFFER, Math.max(0, (r.offer ?? 0) + toInt(action.delta, -MAX_OFFER, MAX_OFFER, 'Change')));
        if (amount === r.offer && g.phase === 'offer') return false;
        this.checkpoint(`Offer ${peso(amount)}`);
        r.offerPrev = r.offer;
        r.offer = amount;
        r.offerSeq += 1;
        r.offers.push(amount);
        g.phase = 'offer';
        return;
      }
      case 'offer:final': {
        const r = this.requireRound();
        this.requirePhase('offer');
        const value = !!action.value;
        if (r.finalOffer === value) return false;
        this.checkpoint(value ? 'Final offer' : 'Cancel final offer');
        r.finalOffer = value;
        return;
      }

      // ---------------- Decisions ----------------
      case 'decision:propose': {
        const r = this.requireRound();
        this.requirePhase('offer');
        const choice: Decision = action.choice === 'pera' ? 'pera' : 'bayong';
        if (choice === 'pera' && !(r.offer && r.offer > 0)) {
          throw new GameError('Make a cash offer before choosing PERA.');
        }
        this.requireNoRevealRunning(r);
        if (r.reveal?.kind === 'quick') {
          r.reveal = null;
          this.clearRevealTimer();
        }
        if (r.pendingDecision === choice) return false;
        r.pendingDecision = choice;
        return;
      }
      case 'decision:cancel': {
        const r = this.requireRound();
        if (!r.pendingDecision) return false;
        r.pendingDecision = null;
        return;
      }
      case 'decision:confirm': {
        const r = this.requireRound();
        this.requirePhase('offer');
        if (!r.pendingDecision) throw new GameError('Choose PERA or BAYONG first.');
        if (r.selected === null) throw new GameError('No bayong selected.');
        const decision = r.pendingDecision;
        this.checkpoint(`Lock decision: ${decision.toUpperCase()}`);
        r.decision = decision;
        r.pendingDecision = null;
        g.phase = 'decision';
        this.resetCountdown();
        g.history = g.history.filter((h) => h.roundId !== r.id);
        g.history.push(this.historyEntry(r));
        return;
      }

      // ---------------- Reveal ----------------
      case 'reveal:chosen': {
        const r = this.requireRound();
        this.requirePhase('decision');
        if (r.selected === null) throw new GameError('No bayong selected.');
        this.checkpoint(`Reveal chosen Bayong #${r.selected + 1}`);
        g.phase = 'reveal';
        this.startReveal(r, r.selected, 'full');
        return;
      }
      case 'reveal:skip': {
        const r = this.requireRound();
        if (!r.reveal || r.reveal.stage === 'open') return false;
        this.openReveal(r);
        this.scheduleReveal();
        return;
      }
      case 'reveal:all': {
        const r = this.requireRound();
        this.requirePhase('reveal', 'results');
        if (!r.chosenRevealed) throw new GameError('Reveal the chosen bayong first.');
        const hidden = r.slots.filter((s) => !s.revealed);
        if (hidden.length === 0) return false;
        this.checkpoint('Reveal all bayongs');
        for (const slot of r.slots) {
          if (!slot.revealed) {
            slot.revealed = true;
            slot.revealOrder = ++r.revealCounter;
          }
        }
        r.revealAllAt = Date.now();
        return;
      }
      case 'results:show': {
        const r = this.requireRound();
        this.requirePhase('reveal');
        if (!r.chosenRevealed) throw new GameError('Reveal the chosen bayong first.');
        this.checkpoint('Show results');
        g.phase = 'results';
        return;
      }

      // ---------------- Countdown ----------------
      case 'countdown:start': {
        const c = g.countdown;
        if (c.running) return false;
        if (c.remainingMs <= 0) c.remainingMs = c.duration * 1000;
        c.running = true;
        c.visible = true;
        c.endsAt = Date.now() + c.remainingMs;
        c.seq += 1;
        this.scheduleCountdown();
        return;
      }
      case 'countdown:pause': {
        const c = g.countdown;
        if (!c.running) return false;
        c.remainingMs = Math.max(0, (c.endsAt ?? Date.now()) - Date.now());
        c.running = false;
        c.endsAt = null;
        c.seq += 1;
        this.clearCountdownTimer();
        return;
      }
      case 'countdown:reset': {
        this.resetCountdown();
        return;
      }
      case 'countdown:duration': {
        const seconds = toInt(action.seconds, 3, 600, 'Countdown');
        this.settings.countdownSeconds = seconds;
        const c = g.countdown;
        c.duration = seconds;
        if (!c.running) c.remainingMs = seconds * 1000;
        c.seq += 1;
        return;
      }

      // ---------------- Undo & effects ----------------
      case 'undo': {
        const entry = this.undoStack.pop();
        if (!entry) throw new GameError('Nothing to undo.');
        this.clearRevealTimer();
        Object.assign(g, entry.snap);
        if (g.round?.reveal) this.scheduleReveal();
        return;
      }
      case 'fx': {
        if (!(FX_TYPES as readonly string[]).includes(action.fx)) throw new GameError('Unknown effect.');
        const sound =
          action.sound && (SOUND_KEYS as readonly string[]).includes(action.sound) ? (action.sound as SoundKey) : undefined;
        this.hooks.onFx({ id: newId('fx_'), type: action.fx, sound });
        return false;
      }

      // ---------------- Settings & prizes ----------------
      case 'settings:update': {
        this.applySettings(action.patch ?? {});
        return;
      }
      case 'prize:create': {
        const prize = this.validPrize({ ...action.prize, id: newId('p_') });
        this.state.prizes.push(prize);
        return;
      }
      case 'prize:update': {
        const idx = this.state.prizes.findIndex((p) => p.id === action.prize?.id);
        if (idx < 0) throw new GameError('Prize not found.');
        this.state.prizes[idx] = this.validPrize(action.prize);
        return;
      }
      case 'prize:delete': {
        const before = this.state.prizes.length;
        this.state.prizes = this.state.prizes.filter((p) => p.id !== action.id);
        if (this.state.prizes.length === before) throw new GameError('Prize not found.');
        this.settings.manualAssignment = this.settings.manualAssignment.map((id) => (id === action.id ? null : id));
        return;
      }
      case 'prizes:restoreSamples': {
        this.state.prizes = samplePrizes();
        this.settings.manualAssignment = [];
        return;
      }
      case 'assignment:set': {
        if (!Array.isArray(action.slots)) throw new GameError('Invalid assignment.');
        const ids = new Set(this.state.prizes.map((p) => p.id));
        this.settings.manualAssignment = action.slots
          .slice(0, MAX_BAYONGS)
          .map((id) => (typeof id === 'string' && ids.has(id) ? id : null));
        return;
      }
      default: {
        throw new GameError('Unknown action.');
      }
    }
  }

  // ------------------------------------------------------------------
  // Helpers
  // ------------------------------------------------------------------

  private validIndex(r: Round, index: unknown): number {
    const i = Number(index);
    if (!Number.isInteger(i) || i < 0 || i >= r.slots.length) throw new GameError('Invalid bayong number.');
    return i;
  }

  private makeRound(contestant: string, number: number, prizes: Prize[]): Round {
    return {
      id: newId('r_'),
      number,
      contestant,
      startedAt: Date.now(),
      slots: prizes.map((p) => ({ prize: structuredClone(p), revealed: false, revealOrder: null })),
      tentative: null,
      selected: null,
      locked: false,
      offer: null,
      offerPrev: null,
      offerSeq: 0,
      offers: [],
      finalOffer: false,
      pendingDecision: null,
      decision: null,
      reveal: null,
      revealSeq: 0,
      revealCounter: 0,
      chosenRevealed: false,
      revealAllAt: null,
      outcome: null,
    };
  }

  /** Decide which prize goes into which bayong. Called once when a round starts — never again. */
  private assignPrizes(): Prize[] {
    const n = clampBayongCount(this.settings.bayongCount);
    const all = this.state.prizes;
    const active = all.filter((p) => p.active);

    if (this.settings.assignmentMode === 'manual') {
      const out: (Prize | undefined)[] = [];
      for (let i = 0; i < n; i++) {
        const id = this.settings.manualAssignment[i];
        out[i] = id ? all.find((p) => p.id === id) : undefined;
      }
      const remaining = shuffle(active.filter((p) => !out.includes(p)));
      for (let i = 0; i < n; i++) {
        if (out[i]) continue;
        const next = remaining.shift() ?? (active.length ? pick(active) : undefined);
        if (!next) throw new GameError('Manual mode: assign a prize to every bayong (or add active prizes).');
        out[i] = next;
      }
      return out as Prize[];
    }

    if (active.length === 0) throw new GameError('No active prizes. Add or enable prizes in the Prizes tab first.');
    const pool = shuffle(active);
    const chosen: Prize[] = [];
    if (this.settings.guaranteeBigPrize) {
      const big = pool.find((p) => p.category === 'jackpot' || p.category === 'cash');
      if (big) chosen.push(big);
    }
    for (const p of pool) {
      if (chosen.length >= n) break;
      if (!chosen.includes(p)) chosen.push(p);
    }
    while (chosen.length < n) chosen.push(pick(pool));
    return shuffle(chosen);
  }

  private historyEntry(r: Round): HistoryEntry {
    const slot = r.slots[r.selected!];
    const decision = r.decision!;
    const offer = r.offer ?? 0;
    return {
      id: newId('h_'),
      roundId: r.id,
      number: r.number,
      contestant: r.contestant,
      selectedNumber: r.selected! + 1,
      finalOffer: r.offer,
      decision,
      prizeName: slot.prize.name,
      prizeValue: slot.prize.value,
      prizeCategory: slot.prize.category,
      wonLabel: decision === 'pera' ? `${peso(offer)} cash` : slot.prize.name,
      cashPaid: decision === 'pera' ? offer : 0,
      prizePaid: decision === 'bayong' ? slot.prize.value : 0,
      at: Date.now(),
    };
  }

  private computeOutcome(r: Round): Outcome {
    const prize = r.slots[r.selected!].prize;
    const decision = r.decision ?? 'bayong';
    const offer = r.offer ?? 0;
    let reaction: Reaction;
    if (decision === 'pera') {
      if (prize.value > offer) {
        reaction = {
          headline: pick(REACTIONS.regret),
          subline: `Mas malaki ng ${peso(prize.value - offer)} ang laman ng bayong!`,
          tone: 'regret',
        };
      } else if (prize.value < offer) {
        reaction = {
          headline: pick(REACTIONS.relief),
          subline: `Mas malaki ng ${peso(offer - prize.value)} ang kinuha mong pera!`,
          tone: 'relief',
        };
      } else {
        reaction = { headline: pick(REACTIONS.even), subline: 'Parehong halaga!', tone: 'neutral' };
      }
    } else if (prize.category === 'jackpot') {
      reaction = { headline: pick(REACTIONS.jackpot), subline: 'Ikaw ang nakakuha ng JACKPOT!', tone: 'jackpot' };
    } else if (prize.category === 'funny' || prize.category === 'consolation') {
      reaction = {
        headline: pick(REACTIONS.funny),
        subline: r.offer ? `Ang alok kanina: ${peso(offer)}…` : 'Maligayang Pasko pa rin!',
        tone: 'funny',
      };
    } else if (r.offer !== null && prize.value < offer) {
      reaction = {
        headline: pick(REACTIONS.bayongLoss),
        subline: `Ang alok kanina: ${peso(offer)}…`,
        tone: 'regret',
      };
    } else {
      reaction = {
        headline: pick(REACTIONS.bayongWin),
        subline: r.offer !== null && prize.value > offer ? `Mas malaki pa sa alok na ${peso(offer)}!` : 'Sulit ang pagtitiwala!',
        tone: 'celebrate',
      };
    }
    return {
      decision,
      offer,
      prizeName: prize.name,
      prizeValue: prize.value,
      prizeCategory: prize.category,
      wonLabel: decision === 'pera' ? `${peso(offer)} Cash` : prize.name,
      wonValue: decision === 'pera' ? offer : prize.value,
      reaction,
    };
  }

  private quickReaction(prize: Prize): Reaction {
    if (prize.category === 'jackpot' || prize.category === 'cash') {
      return { headline: pick(REACTIONS.quickBig), subline: '', tone: 'shock' };
    }
    if (prize.category === 'funny' || prize.category === 'consolation') {
      return { headline: pick(REACTIONS.quickSmall), subline: '', tone: 'relief' };
    }
    return { headline: pick(REACTIONS.quickMid), subline: '', tone: 'neutral' };
  }

  // ------------------------------------------------------------------
  // Reveal choreography (server-timed so every screen stays in sync and
  // prize data is only released at the 'open' stage)
  // ------------------------------------------------------------------

  private startReveal(r: Round, index: number, kind: RevealKind) {
    this.clearRevealTimer();
    r.revealSeq += 1;
    const stages = kind === 'full' ? FULL_REVEAL_STAGES : QUICK_REVEAL_STAGES;
    r.reveal = { index, kind, stage: stages[0][0], seq: r.revealSeq, reaction: null };
    this.scheduleReveal();
  }

  private openReveal(r: Round) {
    const rv = r.reveal;
    if (!rv) return;
    rv.stage = 'open';
    const slot = r.slots[rv.index];
    if (!slot.revealed) {
      slot.revealed = true;
      slot.revealOrder = ++r.revealCounter;
    }
    if (rv.kind === 'full') {
      r.chosenRevealed = true;
      r.outcome = this.computeOutcome(r);
      rv.reaction = r.outcome.reaction;
    } else {
      rv.reaction = this.quickReaction(slot.prize);
    }
  }

  private scheduleReveal() {
    this.clearRevealTimer();
    const r = this.game.round;
    const rv = r?.reveal;
    if (!r || !rv) return;
    const seq = rv.seq;
    if (rv.stage === 'open') {
      if (rv.kind === 'quick') {
        this.revealTimer = setTimeout(() => {
          const cur = this.game.round;
          if (cur?.reveal && cur.reveal.seq === seq && cur.reveal.kind === 'quick') {
            cur.reveal = null;
            this.commit();
          }
        }, QUICK_REVEAL_HOLD_MS);
      }
      return;
    }
    const stages: [string, number][] = rv.kind === 'full' ? FULL_REVEAL_STAGES : QUICK_REVEAL_STAGES;
    const i = stages.findIndex(([s]) => s === rv.stage);
    if (i < 0 || i >= stages.length - 1) {
      this.openReveal(r);
      this.commit();
      this.scheduleReveal();
      return;
    }
    this.revealTimer = setTimeout(() => {
      const cur = this.game.round;
      if (!cur?.reveal || cur.reveal.seq !== seq) return;
      const next = stages[i + 1][0] as RevealStage;
      if (next === 'open') this.openReveal(cur);
      else cur.reveal.stage = next;
      this.commit();
      this.scheduleReveal();
    }, stages[i][1]);
  }

  private clearRevealTimer() {
    if (this.revealTimer) clearTimeout(this.revealTimer);
    this.revealTimer = null;
  }

  // ------------------------------------------------------------------
  // Countdown
  // ------------------------------------------------------------------

  private resetCountdown() {
    const c = this.game.countdown;
    this.clearCountdownTimer();
    c.duration = this.settings.countdownSeconds;
    c.running = false;
    c.visible = false;
    c.endsAt = null;
    c.remainingMs = c.duration * 1000;
    c.seq += 1;
  }

  private scheduleCountdown() {
    this.clearCountdownTimer();
    const c = this.game.countdown;
    if (!c.running || !c.endsAt) return;
    const ms = Math.max(0, c.endsAt - Date.now());
    this.countdownTimer = setTimeout(() => {
      const cur = this.game.countdown;
      if (!cur.running) return;
      cur.running = false;
      cur.endsAt = null;
      cur.remainingMs = 0;
      cur.seq += 1;
      this.commit();
    }, ms);
  }

  private clearCountdownTimer() {
    if (this.countdownTimer) clearTimeout(this.countdownTimer);
    this.countdownTimer = null;
  }

  private resumeTimers() {
    this.scheduleCountdown();
    if (this.game.round?.reveal) this.scheduleReveal();
  }

  // ------------------------------------------------------------------
  // Validation
  // ------------------------------------------------------------------

  private validPrize(p: Partial<Prize>): Prize {
    const name = cleanText(p.name, 60);
    if (!name) throw new GameError('Prize name is required.');
    const category = CATEGORIES.includes(p.category as never) ? (p.category as Prize['category']) : 'regular';
    return {
      id: String(p.id),
      name,
      value: toInt(p.value ?? 0, 0, 1_000_000_000, 'Prize value'),
      category,
      image: validUrl(p.image),
      message: cleanText(p.message, 160),
      active: p.active !== false,
    };
  }

  private applySettings(patch: Partial<Settings>) {
    const s = this.settings;
    if (patch.eventTitle !== undefined) s.eventTitle = cleanText(patch.eventTitle, 60);
    if (patch.familyName !== undefined) s.familyName = cleanText(patch.familyName, 60);
    if (patch.pin !== undefined) {
      const pin = String(patch.pin).trim();
      if (!/^\d{4,8}$/.test(pin)) throw new GameError('PIN must be 4 to 8 digits.');
      s.pin = pin;
    }
    if (patch.bayongCount !== undefined) s.bayongCount = clampBayongCount(Number(patch.bayongCount));
    if (patch.assignmentMode !== undefined) s.assignmentMode = patch.assignmentMode === 'manual' ? 'manual' : 'random';
    if (patch.guaranteeBigPrize !== undefined) s.guaranteeBigPrize = !!patch.guaranteeBigPrize;
    if (patch.budget !== undefined) s.budget = toInt(patch.budget, 0, 1_000_000_000, 'Budget');
    if (patch.countdownSeconds !== undefined) {
      s.countdownSeconds = toInt(patch.countdownSeconds, 3, 600, 'Countdown');
      const c = this.game.countdown;
      c.duration = s.countdownSeconds;
      if (!c.running) c.remainingMs = c.duration * 1000;
      c.seq += 1;
    }
    if (patch.manualAssignment !== undefined && Array.isArray(patch.manualAssignment)) {
      const ids = new Set(this.state.prizes.map((p) => p.id));
      s.manualAssignment = patch.manualAssignment
        .slice(0, MAX_BAYONGS)
        .map((id) => (typeof id === 'string' && ids.has(id) ? id : null));
    }
    if (patch.sound !== undefined) {
      const snd = patch.sound;
      if (snd.enabled !== undefined) s.sound.enabled = !!snd.enabled;
      if (snd.volume !== undefined) s.sound.volume = Math.min(1, Math.max(0, Number(snd.volume) || 0));
      if (snd.custom !== undefined) {
        const custom: Partial<Record<SoundKey, string>> = {};
        for (const key of SOUND_KEYS) {
          const url = validUrl(snd.custom[key]);
          if (url) custom[key] = url;
        }
        s.sound.custom = custom;
      }
    }
  }
}
