import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DEFAULT_SETTINGS, SAMPLE_PRIZES, clampBayongCount } from '../shared/constants';
import type { GameState, PersistedState, Prize, Settings } from '../shared/types';

export const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(ROOT_DIR, 'data');
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
export const GAMES_DIR = path.join(DATA_DIR, 'games');
/** Where versions before multi-game support kept their only game. */
export const LEGACY_STATE_FILE = path.join(DATA_DIR, 'state.json');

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

/** Reads one saved game. An unreadable file is backed up and replaced by a fresh game. */
export function readState(file: string): PersistedState {
  try {
    return normalize(JSON.parse(fs.readFileSync(file, 'utf8')) as Partial<PersistedState>);
  } catch (err) {
    const backup = file + '.corrupt-' + Date.now();
    try {
      fs.copyFileSync(file, backup);
    } catch {
      /* ignore */
    }
    console.warn(`⚠️  Could not read ${file} (${(err as Error).message}). Starting fresh; old file kept at ${backup}`);
    return defaultState();
  }
}

/** Debounced, atomic saving of one game to its own file. */
export class GameStore {
  private pending: NodeJS.Timeout | null = null;
  private latest: PersistedState | null = null;
  private removed = false;

  constructor(private readonly file: string) {}

  save(state: PersistedState) {
    if (this.removed) return;
    this.latest = state;
    if (this.pending) return;
    this.pending = setTimeout(() => {
      this.pending = null;
      this.write();
    }, 150);
  }

  /** Writes now. Returns false if the file could not be written. */
  flush(): boolean {
    this.cancelPending();
    return this.write();
  }

  remove() {
    this.cancelPending();
    this.removed = true;
    this.latest = null;
    fs.rmSync(this.file, { force: true });
  }

  private cancelPending() {
    if (this.pending) clearTimeout(this.pending);
    this.pending = null;
  }

  private write(): boolean {
    if (!this.latest) return true;
    const tmp = this.file + '.tmp';
    try {
      fs.writeFileSync(tmp, JSON.stringify(this.latest, null, 2));
      fs.renameSync(tmp, this.file);
      return true;
    } catch (err) {
      console.error('Failed to save game state:', (err as Error).message);
      return false;
    }
  }
}
