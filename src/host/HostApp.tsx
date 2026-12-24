import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ActionResult, HostAction, HostState } from '../../shared/types';
import Bayong from '../components/Bayong';
import GameMissing from '../components/GameMissing';
import LoadingScreen from '../components/LoadingScreen';
import { gameExists, useHostConnection, type HostStatus } from '../lib/connection';
import { getStoredPin, storePin } from '../lib/pin';
import { useShortcuts, type ShortcutContext } from '../lib/shortcuts';
import { sound } from '../lib/sound';
import GameTab from './GameTab';
import HistoryTab from './HistoryTab';
import PrizesTab from './PrizesTab';
import SettingsTab from './SettingsTab';
import { Btn, Modal, UiProvider, inputCls, useUi } from './ui';

// ---------------------------------------------------------------------------

interface HostCtx {
  state: HostState;
  pin: string;
  act: (action: HostAction, okMsg?: string) => Promise<ActionResult>;
  adoptPin: (pin: string) => void;
  askName: () => void;
  askOffer: () => void;
}

const Ctx = createContext<HostCtx | null>(null);

export function useHost() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useHost outside provider');
  return c;
}

// ---------------------------------------------------------------------------

function Login({
  code,
  status,
  lockSeconds,
  onSubmit,
}: {
  code: string;
  status: HostStatus;
  lockSeconds: number;
  onSubmit: (pin: string) => void;
}) {
  const [pin, setPin] = useState('');
  const press = (d: string) => setPin((p) => (p + d).slice(0, 8));
  const error =
    status === 'denied' ? 'Mali ang PIN. Subukan ulit.' : status === 'locked' ? `Too many tries — wait ${lockSeconds}s.` : null;
  return (
    <div className="host-bg flex min-h-full flex-col items-center justify-center px-6 py-10">
      <div className="float-y">
        <Bayong width={110} number={1} glow />
      </div>
      <h1 className="mt-4 text-center font-display text-4xl gold-fill">PERA O BAYONG?</h1>
      <p className="text-sm font-bold uppercase tracking-[0.3em] text-white/60">Host controller</p>
      <p className="mb-6 mt-1 text-sm text-white/60">
        Game <b className="font-mono text-lg tracking-widest text-gold-200">{code}</b> ·{' '}
        <a href="/" className="underline">
          change
        </a>
      </p>
      <form
        className="w-full max-w-xs"
        onSubmit={(e) => {
          e.preventDefault();
          if (pin.length >= 4) onSubmit(pin);
        }}
      >
        <div className="mb-3 flex h-16 items-center justify-center gap-3 rounded-2xl bg-black/30 text-4xl tracking-[0.5em] text-gold-200">
          {pin ? '•'.repeat(pin.length) : <span className="text-base tracking-normal text-white/40">Enter host PIN</span>}
        </div>
        {error && <p className="mb-3 text-center text-sm font-bold text-red-300">{error}</p>}
        <div className="grid grid-cols-3 gap-3">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <Btn key={d} big onClick={() => press(d)} className="text-2xl">
              {d}
            </Btn>
          ))}
          <Btn big tone="ghost" onClick={() => setPin((p) => p.slice(0, -1))}>
            ⌫
          </Btn>
          <Btn big onClick={() => press('0')} className="text-2xl">
            0
          </Btn>
          <Btn big tone="gold" type="submit" disabled={pin.length < 4}>
            OK
          </Btn>
        </div>
        <input
          className="sr-only"
          inputMode="numeric"
          autoFocus
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
        />
      </form>
      <p className="mt-6 max-w-xs text-center text-xs text-white/40">Use the PIN chosen when this game was created. The server also prints it in its terminal when it starts.</p>
    </div>
  );
}

// ---------------------------------------------------------------------------

const TABS = [
  { id: 'game', label: 'Laro', icon: '🎮' },
  { id: 'prizes', label: 'Premyo', icon: '🎁' },
  { id: 'history', label: 'Talaan', icon: '📒' },
  { id: 'settings', label: 'Settings', icon: '⚙️' },
] as const;
type TabId = (typeof TABS)[number]['id'];

const PHASE_LABEL: Record<string, string> = {
  welcome: 'Title screen',
  intro: 'Intro',
  choose: 'Pumipili',
  offer: 'Alok',
  decision: 'Desisyon',
  reveal: 'Reveal',
  results: 'Resulta',
};

function shortcutCtx(s: HostState): ShortcutContext {
  const r = s.game.round;
  return {
    phase: s.game.phase,
    hasRound: !!r,
    locked: !!r?.locked,
    tentative: r?.tentative ?? null,
    selected: r?.selected ?? null,
    slots: r?.slots.length ?? 0,
    revealedSlots: r?.slots.map((x) => x.revealed) ?? [],
    pendingDecision: r?.pendingDecision ?? null,
    finalOffer: !!r?.finalOffer,
    revealOpen: r?.reveal ? r.reveal.stage === 'open' : true,
    revealKind: r?.reveal?.kind ?? null,
    chosenRevealed: !!r?.chosenRevealed,
    countdownRunning: s.game.countdown.running,
  };
}


function HostShell({
  state,
  status,
  pin,
  send,
  adoptPin,
  logout,
}: {
  state: HostState;
  status: HostStatus;
  pin: string;
  send: (a: HostAction) => Promise<ActionResult>;
  adoptPin: (p: string) => void;
  logout: () => void;
}) {
  const ui = useUi();
  const [tab, setTab] = useState<TabId>('game');
  const [nameOpen, setNameOpen] = useState(false);
  const [offerOpen, setOfferOpen] = useState(false);
  const [nameValue, setNameValue] = useState('');
  const [offerValue, setOfferValue] = useState('');

  useEffect(() => {
    sound.configure(state.settings.sound);
  }, [state.settings.sound]);

  const act = useCallback(
    async (action: HostAction, okMsg?: string) => {
      const res = await send(action);
      if (!res.ok) ui.toast(res.error ?? 'Action failed');
      else if (okMsg) ui.toast(okMsg, 'ok');
      if (navigator.vibrate && res.ok) navigator.vibrate(15);
      return res;
    },
    [send, ui],
  );

  const askName = useCallback(() => {
    setNameValue('');
    setNameOpen(true);
  }, []);
  const askOffer = useCallback(() => {
    setOfferValue('');
    setOfferOpen(true);
  }, []);

  const ctx = useMemo(() => shortcutCtx(state), [state]);
  useShortcuts(
    ctx,
    {
      send: (a) => void act(a),
      askName,
      askOffer,
      toggleHelp: () => setTab('settings'),
    },
    !nameOpen && !offerOpen,
  );

  const value: HostCtx = { state, pin, act, adoptPin, askName, askOffer };
  const g = state.game;
  const undo = state.undo;

  return (
    <Ctx.Provider value={value}>
      <div className="host-bg flex min-h-full flex-col">
        <header className="sticky top-0 z-40 border-b border-gold-400/20 bg-wine-950/85 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur">
          <div className="mx-auto flex max-w-3xl items-center gap-3">
            <div className="min-w-0 flex-1">
              <div className="font-display text-xl leading-none gold-fill">PERA O BAYONG?</div>
              <div className="mt-1 flex items-center gap-2 text-xs text-white/60">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${status === 'connected' ? 'bg-green-400' : 'animate-pulse bg-amber-400'}`}
                />
                {status === 'connected' ? 'Live' : 'Reconnecting…'}
                <span className="rounded-full bg-white/10 px-2 py-0.5 font-bold text-gold-200">{PHASE_LABEL[g.phase]}</span>
                <span title="Game code" className="font-mono font-bold tracking-wider text-gold-200">
                  {state.code}
                </span>
                <span title="TV displays connected">📺 {state.connections.displays}</span>
              </div>
            </div>
            <Btn
              tone="dark"
              disabled={!undo.available}
              title={undo.label ?? ''}
              onClick={async () => {
                const label = undo.label;
                const res = await act({ type: 'undo' });
                if (res.ok && label) ui.toast(`Undone: ${label}`, 'ok');
              }}
            >
              ↶ Undo
            </Btn>
          </div>
          {status !== 'connected' && (
            <div className="mx-auto mt-2 max-w-3xl rounded-xl bg-amber-500/20 px-3 py-2 text-xs font-bold text-amber-200">
              Connection lost — reconnecting automatically. Your game is safe on the server.
            </div>
          )}
        </header>

        <main className="mx-auto w-full max-w-3xl flex-1 px-3 pb-28 pt-3">
          {tab === 'game' && <GameTab />}
          {tab === 'prizes' && <PrizesTab />}
          {tab === 'history' && <HistoryTab />}
          {tab === 'settings' && <SettingsTab logout={logout} />}
        </main>

        <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-gold-400/20 bg-wine-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
          <div className="mx-auto grid max-w-3xl grid-cols-4">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex flex-col items-center gap-0.5 py-2.5 text-xs font-bold ${tab === t.id ? 'text-gold-300' : 'text-white/50'}`}
              >
                <span className="text-xl">{t.icon}</span>
                {t.label}
              </button>
            ))}
          </div>
        </nav>
      </div>

      <Modal open={nameOpen} onClose={() => setNameOpen(false)} title="Bagong kalahok">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setNameOpen(false);
            void act({ type: 'round:new', contestant: nameValue });
          }}
          className="flex flex-col gap-3"
        >
          <input autoFocus className={inputCls} placeholder="e.g. Tita Marites" value={nameValue} onChange={(e) => setNameValue(e.target.value)} maxLength={40} />
          <Btn tone="gold" big type="submit">
            Introduce contestant ▶
          </Btn>
        </form>
      </Modal>
      <Modal open={offerOpen} onClose={() => setOfferOpen(false)} title="Custom offer">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setOfferOpen(false);
            void act({ type: 'offer:set', amount: Number(offerValue) || 0 });
          }}
          className="flex flex-col gap-3"
        >
          <input
            autoFocus
            inputMode="numeric"
            className={`${inputCls} text-3xl`}
            placeholder="₱"
            value={offerValue}
            onChange={(e) => setOfferValue(e.target.value.replace(/\D/g, '').slice(0, 8))}
          />
          <Btn tone="green" big type="submit" disabled={!offerValue}>
            Set offer
          </Btn>
        </form>
      </Modal>
    </Ctx.Provider>
  );
}

// ---------------------------------------------------------------------------

export default function HostApp({ code }: { code: string }) {
  const [pin, setPin] = useState<string | null>(() => getStoredPin(code));
  const conn = useHostConnection(code, pin);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    document.title = 'Host · Pera o Bayong?';
  }, []);

  // Without a PIN there is no connection yet that could tell us the game is gone.
  useEffect(() => {
    gameExists(code)
      .then((ok) => setMissing(!ok))
      .catch(() => {});
  }, [code]);

  if (missing || conn.status === 'missing') return <GameMissing code={code} />;
  if (!pin || conn.status === 'denied' || conn.status === 'locked') {
    return (
      <Login
        code={code}
        status={conn.status}
        lockSeconds={conn.lockSeconds}
        onSubmit={(p) => {
          if (p === pin) {
            // same PIN again: force a fresh attempt
            setPin(null);
            setTimeout(() => setPin(p), 0);
          } else setPin(p);
        }}
      />
    );
  }
  if (!conn.state) return <LoadingScreen label="Kumokonekta sa laro…" />;

  return (
    <UiProvider>
      <HostShell
        state={conn.state}
        status={conn.status}
        pin={pin}
        send={conn.send}
        adoptPin={(p) => {
          conn.adoptPin(p);
          setPin(p);
        }}
        logout={() => {
          storePin(code, null);
          setPin(null);
        }}
      />
    </UiProvider>
  );
}
