import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { GAME_CODE_ALPHABET, GAME_CODE_LENGTH, parseGameCode } from '../shared/constants';
import type { FxEvent, PersistedState } from '../shared/types';
import { GameEngine } from './game';
import { GAMES_DIR, GameStore, LEGACY_STATE_FILE, UPLOAD_DIR, defaultState, readState } from './persistence';

const MAX_GAMES = Number(process.env.MAX_GAMES) || 50;

export interface GameHooks {
  onChange: (session: GameSession) => void;
  onFx: (session: GameSession, fx: FxEvent) => void;
}

/** One running game: its engine, its save file and its PIN protection. */
export class GameSession {
  readonly engine: GameEngine;
  readonly store: GameStore;
  private failures = new Map<string, { count: number; until: number }>();

  constructor(
    readonly code: string,
    state: PersistedState,
    hooks: GameHooks,
  ) {
    this.store = new GameStore(path.join(GAMES_DIR, `${code}.json`));
    this.engine = new GameEngine(state, {
      onSave: (s) => this.store.save(s),
      onChange: () => hooks.onChange(this),
      onFx: (fx) => hooks.onFx(this, fx),
    });
  }

  get settings() {
    return this.engine.state.settings;
  }

  /** PIN check with simple brute-force protection, counted per game and address. */
  checkPin(ip: string, candidate: unknown): { ok: true } | { ok: false; error: string } {
    const now = Date.now();
    const f = this.failures.get(ip);
    if (f && f.until > now) {
      return { ok: false, error: `LOCKED:${Math.ceil((f.until - now) / 1000)}` };
    }
    const a = Buffer.from(String(candidate ?? ''));
    const b = Buffer.from(this.settings.pin);
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      this.failures.delete(ip);
      return { ok: true };
    }
    const count = (f?.count ?? 0) + 1;
    const until = count >= 5 ? now + Math.min(5 * 60_000, 15_000 * 2 ** (count - 5)) : 0;
    this.failures.set(ip, { count, until });
    return { ok: false, error: 'INVALID_PIN' };
  }
}

export class GameManager {
  private sessions = new Map<string, GameSession>();

  constructor(private readonly hooks: GameHooks) {}

  /** Loads every saved game, and makes sure there is at least one. Returns how many were recovered. */
  loadAll(): number {
    fs.mkdirSync(GAMES_DIR, { recursive: true });
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    for (const file of fs.readdirSync(GAMES_DIR)) {
      if (!file.endsWith('.json')) continue;
      const code = file.slice(0, -'.json'.length);
      if (parseGameCode(code) !== code) continue;
      this.sessions.set(code, new GameSession(code, readState(path.join(GAMES_DIR, file)), this.hooks));
    }
    this.importLegacyGame();
    const recovered = this.sessions.size;
    if (recovered === 0) this.add(defaultState());
    return recovered;
  }

  /** Turns the single save file of older versions into a regular game. The old file is kept as a backup. */
  private importLegacyGame() {
    if (!fs.existsSync(LEGACY_STATE_FILE)) return;
    const { saved } = this.add(readState(LEGACY_STATE_FILE));
    if (!saved) return; // keep the old file so the next start can try again
    let backup = `${LEGACY_STATE_FILE}.bak`;
    if (fs.existsSync(backup)) backup += `-${Date.now()}`;
    fs.renameSync(LEGACY_STATE_FILE, backup);
  }

  private add(state: PersistedState): { session: GameSession; saved: boolean } {
    const session = new GameSession(this.newCode(), state, this.hooks);
    this.sessions.set(session.code, session);
    // Save right away so the code still works after a restart.
    session.store.save(state);
    return { session, saved: session.store.flush() };
  }

  private newCode(): string {
    for (;;) {
      let code = '';
      for (let i = 0; i < GAME_CODE_LENGTH; i++) code += GAME_CODE_ALPHABET[crypto.randomInt(GAME_CODE_ALPHABET.length)];
      if (!this.sessions.has(code)) return code;
    }
  }

  create(input: { familyName?: unknown; pin?: unknown }): { ok: true; session: GameSession } | { ok: false; error: string } {
    if (this.sessions.size >= MAX_GAMES) {
      return { ok: false, error: 'This server has no room for more games. Delete one you no longer need first.' };
    }
    const { session } = this.add(defaultState());
    const res = session.engine.dispatch({
      type: 'settings:update',
      patch: { familyName: String(input.familyName ?? ''), pin: String(input.pin ?? '') },
    });
    if (!res.ok) {
      this.remove(session);
      return { ok: false, error: res.error ?? 'Could not create the game.' };
    }
    session.store.flush();
    return { ok: true, session };
  }

  get(code: unknown): GameSession | undefined {
    const parsed = parseGameCode(code);
    return parsed ? this.sessions.get(parsed) : undefined;
  }

  all(): GameSession[] {
    return [...this.sessions.values()];
  }

  /** Deletes a game together with its save file and uploads. */
  remove(session: GameSession) {
    session.engine.dispose();
    session.store.remove();
    this.sessions.delete(session.code);
    for (const file of fs.readdirSync(UPLOAD_DIR)) {
      if (file.startsWith(`${session.code}-`)) fs.rmSync(path.join(UPLOAD_DIR, file), { force: true });
    }
  }

  flushAll() {
    for (const session of this.sessions.values()) session.store.flush();
  }
}
