import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DEFAULT_SETTINGS, SAMPLE_PRIZES, clampBayongCount } from '../shared/constants';
import type { GameState, PersistedState, Prize, Settings } from '../shared/types';

export const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(ROOT_DIR, 'data');
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
export const STATE_FILE = path.join(DATA_DIR, 'state.json');

export function newId(prefix = ''): string {
  return prefix + crypto.randomBytes(6).toString('hex');
}

export function samplePrizes(): Prize[] {
  return SAMPLE_PRIZES.map((p) => ({ ...p, id: newId('p_') }));
}

export function freshGame(countdownSeconds: number): GameState {
  return {
    phase: 'welcome',
    round: null,
    countdown: {
      duration: countdownSeconds,
      running: false,
      visible: false,
      endsAt: null,
      remainingMs: countdownSeconds * 1000,
      seq: 0,
    },
    history: [],
    roundCounter: 0,
  };
}

export function defaultState(): PersistedState {
  const settings: Settings = structuredClone(DEFAULT_SETTINGS);
  if (process.env.HOST_PIN && /^\d{4,8}$/.test(process.env.HOST_PIN)) settings.pin = process.env.HOST_PIN;
  return {
    version: 1,
    settings,
    prizes: samplePrizes(),
    game: freshGame(settings.countdownSeconds),
  };
}

/** Merge a possibly old/partial saved file with current defaults so upgrades never crash. */
function normalize(raw: Partial<PersistedState>): PersistedState {
  const base = defaultState();
  const settings: Settings = {
    ...base.settings,
    ...(raw.settings ?? {}),
    sound: { ...base.settings.sound, ...(raw.settings?.sound ?? {}) },
  };
  settings.bayongCount = clampBayongCount(settings.bayongCount);
  if (!Array.isArray(settings.manualAssignment)) settings.manualAssignment = [];
  const prizes = Array.isArray(raw.prizes) ? raw.prizes.map((p) => ({ ...p, active: p.active !== false })) : base.prizes;
  const game: GameState = { ...base.game, ...(raw.game ?? {}) };
  game.countdown = { ...base.game.countdown, ...(raw.game?.countdown ?? {}) };
  if (!Array.isArray(game.history)) game.history = [];
  return { version: 1, settings, prizes, game };
}

export function loadState(): { state: PersistedState; restored: boolean } {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  try {
    if (fs.existsSync(STATE_FILE)) {
      const raw = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) as Partial<PersistedState>;
      return { state: normalize(raw), restored: true };
    }
  } catch (err) {
    const backup = STATE_FILE + '.corrupt-' + Date.now();
    try {
      fs.copyFileSync(STATE_FILE, backup);
    } catch {
      /* ignore */
    }
    console.warn(`⚠️  Could not read ${STATE_FILE} (${(err as Error).message}). Starting fresh; old file kept at ${backup}`);
  }
  return { state: defaultState(), restored: false };
}

let pending: NodeJS.Timeout | null = null;
let latest: PersistedState | null = null;

function writeNow() {
  if (!latest) return;
  const tmp = STATE_FILE + '.tmp';
  try {
    fs.writeFileSync(tmp, JSON.stringify(latest, null, 2));
    fs.renameSync(tmp, STATE_FILE);
  } catch (err) {
    console.error('Failed to save game state:', (err as Error).message);
  }
}

/** Debounced, atomic save. */
export function saveState(state: PersistedState) {
  latest = state;
  if (pending) return;
  pending = setTimeout(() => {
    pending = null;
    writeNow();
  }, 150);
}

export function flushState() {
  if (pending) {
    clearTimeout(pending);
    pending = null;
  }
  writeNow();
}
