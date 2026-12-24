// Shared types between the server, the TV display and the host controller.

export type PrizeCategory = 'jackpot' | 'cash' | 'regular' | 'funny' | 'consolation';

export interface Prize {
  id: string;
  name: string;
  value: number;
  category: PrizeCategory;
  /** URL of the prize image (built-in illustration or uploaded file). */
  image: string | null;
  /** Custom message shown when the prize is revealed. */
  message: string;
  /** Inactive prizes are skipped by random assignment. */
  active: boolean;
}

export type AssignmentMode = 'random' | 'manual';

export const SOUND_KEYS = [
  'jingle',
  'whoosh',
  'intro',
  'point',
  'select',
  'offer',
  'offerDown',
  'final',
  'heartbeat',
  'tick',
  'buzzer',
  'drumroll',
  'count',
  'reveal',
  'jackpot',
  'celebrate',
  'funny',
  'regret',
  'applause',
  'horn',
] as const;
export type SoundKey = (typeof SOUND_KEYS)[number];

export interface SoundSettings {
  enabled: boolean;
  /** 0..1 */
  volume: number;
  /** User-uploaded overrides, keyed by sound. */
  custom: Partial<Record<SoundKey, string>>;
}

export interface Settings {
  eventTitle: string;
  familyName: string;
  pin: string;
  bayongCount: number;
  assignmentMode: AssignmentMode;
  /** In random mode, always include at least one Jackpot/Cash prize. */
  guaranteeBigPrize: boolean;
  /** Prize ids per bayong slot for manual mode (index 0 = Bayong #1). */
  manualAssignment: (string | null)[];
  countdownSeconds: number;
  budget: number;
  sound: SoundSettings;
}

export type Phase = 'welcome' | 'intro' | 'choose' | 'offer' | 'decision' | 'reveal' | 'results';
export type Decision = 'pera' | 'bayong';
export type RevealKind = 'full' | 'quick';
export type FullRevealStage =
  | 'darken'
  | 'spotlight'
  | 'shake'
  | 'glow'
  | 'count3'
  | 'count2'
  | 'count1'
  | 'open';
export type QuickRevealStage = 'focus' | 'shake' | 'open';
export type RevealStage = FullRevealStage | QuickRevealStage;

export type Tone = 'jackpot' | 'celebrate' | 'funny' | 'regret' | 'relief' | 'neutral' | 'shock';

export interface Reaction {
  headline: string;
  subline: string;
  tone: Tone;
}

export interface Slot {
  /** Snapshot of the prize at the time the round started — never changes during the round. */
  prize: Prize;
  revealed: boolean;
  /** Order in which the slot was revealed (for staggered animations). */
  revealOrder: number | null;
}

export interface RevealState {
  index: number;
  kind: RevealKind;
  stage: RevealStage;
  seq: number;
  reaction: Reaction | null;
}

export interface Outcome {
  decision: Decision;
  offer: number;
  prizeName: string;
  prizeValue: number;
  prizeCategory: PrizeCategory;
  wonLabel: string;
  wonValue: number;
  reaction: Reaction;
}

export interface Round {
  id: string;
  number: number;
  contestant: string;
  startedAt: number;
  slots: Slot[];
  tentative: number | null;
  selected: number | null;
  locked: boolean;
  offer: number | null;
  offerPrev: number | null;
  offerSeq: number;
  offers: number[];
  finalOffer: boolean;
  pendingDecision: Decision | null;
  decision: Decision | null;
  reveal: RevealState | null;
  revealSeq: number;
  revealCounter: number;
  chosenRevealed: boolean;
  revealAllAt: number | null;
  outcome: Outcome | null;
}

export interface Countdown {
  duration: number;
  running: boolean;
  visible: boolean;
  /** Server timestamp when the countdown hits zero (only when running). */
  endsAt: number | null;
  /** Remaining time when paused / stopped. */
  remainingMs: number;
  seq: number;
}

export interface HistoryEntry {
  id: string;
  roundId: string;
  number: number;
  contestant: string;
  selectedNumber: number;
  finalOffer: number | null;
  decision: Decision;
  prizeName: string;
  prizeValue: number;
  prizeCategory: PrizeCategory;
  wonLabel: string;
  cashPaid: number;
  prizePaid: number;
  at: number;
}

export interface GameState {
  phase: Phase;
  round: Round | null;
  countdown: Countdown;
  history: HistoryEntry[];
  roundCounter: number;
}

export interface PersistedState {
  version: 1;
  settings: Settings;
  prizes: Prize[];
  game: GameState;
}

export interface ServerInfo {
  port: number;
  addresses: string[];
  primary: string;
  /** Page for creating or joining a game. */
  homeUrl: string;
}

/** Server info plus the links of one game. */
export interface NetworkInfo extends ServerInfo {
  hostUrl: string;
  displayUrl: string;
}

/** Full state, only ever sent to authenticated host controllers. */
export interface HostState {
  /** Code of the game this controller belongs to. */
  code: string;
  serverTime: number;
  settings: Settings;
  prizes: Prize[];
  game: GameState;
  undo: { available: boolean; label: string | null; depth: number };
  connections: { hosts: number; displays: number };
  network: NetworkInfo;
}

// ---------- Audience-safe projection ----------

export interface PublicPrize {
  name: string;
  value: number;
  category: PrizeCategory;
  image: string | null;
  message: string;
}

export interface PublicSlot {
  number: number;
  revealed: boolean;
  revealOrder: number | null;
  /** Only present once the slot has been revealed. */
  prize: PublicPrize | null;
}

export interface PublicReveal {
  index: number;
  kind: RevealKind;
  stage: RevealStage;
  seq: number;
  /** Only present at the 'open' stage. */
  prize: PublicPrize | null;
  reaction: Reaction | null;
}

export interface PublicRound {
  id: string;
  number: number;
  contestant: string;
  slots: PublicSlot[];
  tentative: number | null;
  selected: number | null;
  locked: boolean;
  offer: number | null;
  offerPrev: number | null;
  offerSeq: number;
  finalOffer: boolean;
  pendingDecision: Decision | null;
  decision: Decision | null;
  reveal: PublicReveal | null;
  chosenRevealed: boolean;
  revealAllAt: number | null;
  /** Only present once the chosen bayong has been revealed. */
  outcome: Outcome | null;
}

export interface PublicState {
  serverTime: number;
  phase: Phase;
  eventTitle: string;
  familyName: string;
  sound: SoundSettings;
  round: PublicRound | null;
  countdown: Countdown;
  hostConnected: boolean;
}

// ---------- Effects & actions ----------

export const FX_TYPES = [
  'confetti',
  'fireworks',
  'drumroll',
  'applause',
  'sad',
  'shake',
  'lights',
  'spotlight',
  'coins',
  'horn',
  'sound',
] as const;
export type FxType = (typeof FX_TYPES)[number];

export interface FxEvent {
  id: string;
  type: FxType;
  sound?: SoundKey;
}

export type HostAction =
  | { type: 'round:new'; contestant: string }
  | { type: 'round:rename'; contestant: string }
  | { type: 'round:reset' }
  | { type: 'game:title' }
  | { type: 'game:reset' }
  | { type: 'phase:choose' }
  | { type: 'phase:offer' }
  | { type: 'bayong:point'; index: number | null }
  | { type: 'bayong:lock'; index: number }
  | { type: 'bayong:revealOther'; index: number }
  | { type: 'reveal:close' }
  | { type: 'offer:set'; amount: number }
  | { type: 'offer:adjust'; delta: number }
  | { type: 'offer:final'; value: boolean }
  | { type: 'decision:propose'; choice: Decision }
  | { type: 'decision:cancel' }
  | { type: 'decision:confirm' }
  | { type: 'reveal:chosen' }
  | { type: 'reveal:skip' }
  | { type: 'reveal:all' }
  | { type: 'results:show' }
  | { type: 'countdown:start' }
  | { type: 'countdown:pause' }
  | { type: 'countdown:reset' }
  | { type: 'countdown:duration'; seconds: number }
  | { type: 'undo' }
  | { type: 'fx'; fx: FxType; sound?: SoundKey }
  | { type: 'settings:update'; patch: Partial<Settings> }
  | { type: 'prize:create'; prize: Omit<Prize, 'id'> }
  | { type: 'prize:update'; prize: Prize }
  | { type: 'prize:delete'; id: string }
  | { type: 'prizes:restoreSamples' }
  | { type: 'assignment:set'; slots: (string | null)[] };

export interface ActionResult {
  ok: boolean;
  error?: string;
}
