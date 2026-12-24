import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { HostAction, PublicState } from '../../shared/types';
import GameMissing from '../components/GameMissing';
import { fxBus } from '../lib/bus';
import { useHostConnection, usePublicState } from '../lib/connection';
import { getStoredPin, storePin } from '../lib/pin';
import { SHORTCUT_HELP, useShortcuts, type ShortcutContext } from '../lib/shortcuts';
import { sound } from '../lib/sound';
import Background, { type BackgroundProps } from './Background';
import CurtainWipe from './CurtainWipe';
import FxLayer from './FxLayer';
import Particles from './Particles';
import Stage from './Stage';
import Board from './scenes/Board';
import Intro from './scenes/Intro';
import Results from './scenes/Results';
import Reveal from './scenes/Reveal';
import Welcome from './scenes/Welcome';
import { playHostFx, useDirector } from './useDirector';

function backgroundFor(s: PublicState | null): BackgroundProps & { particles: number } {
  if (!s) return { rays: true, particles: 1 };
  const r = s.round;
  switch (s.phase) {
    case 'welcome':
      return { rays: true, beams: true, particles: 1 };
    case 'intro':
      return { rays: true, beams: true, dim: 0.15, particles: 1 };
    case 'choose':
      return r?.locked ? { dim: 0.35, beams: false, particles: 0.7 } : { beams: true, particles: 1 };
    case 'offer':
      if (r?.reveal?.kind === 'quick') return { dim: 0.5, beams: false, particles: 0.4 };
      return r?.pendingDecision ? { dim: 0.4, beams: false, particles: 0.6 } : { beams: false, dim: 0.05, particles: 0.9 };
    case 'decision':
      return r?.decision === 'bayong' ? { dim: 0.6, beams: false, particles: 0.5 } : { rays: true, beams: false, dim: 0.1, particles: 1 };
    case 'reveal': {
      if (r?.revealAllAt) return { rays: true, dim: 0.35, beams: false, particles: 0.8 };
      const st = r?.reveal?.stage;
      if (st === 'open') return { rays: true, dim: 0.45, beams: false, particles: 1 };
      if (st === 'darken') return { dim: 0.75, beams: false, particles: 0.3, parols: true };
      return { dim: 0.88, beams: false, particles: 0.2 };
    }
    case 'results':
      return { rays: true, beams: true, dim: 0.1, particles: 1, tint: 'green' };
  }
}

function shortcutContext(s: PublicState | null): ShortcutContext | null {
  if (!s) return null;
  const r = s.round;
  return {
    phase: s.phase,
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
    countdownRunning: s.countdown.running,
  };
}

function toggleFullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  else void document.documentElement.requestFullscreen?.().catch(() => {});
}

type Prompt = { kind: 'name' } | { kind: 'offer' } | null;

export default function DisplayApp({ code }: { code: string }) {
  const { state, connected, missing } = usePublicState(code, playHostFx);
  const [operatorPin, setOperatorPin] = useState<string | null>(() => getStoredPin(code));
  const operator = useHostConnection(code, operatorPin);
  const isOperator = operator.status === 'connected';
  const [help, setHelp] = useState(false);
  const [prompt, setPrompt] = useState<Prompt>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [audioReady, setAudioReady] = useState(sound.unlocked);
  const [idle, setIdle] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);
  const [lights, setLights] = useState(false);
  const idleTimer = useRef<number>(0);

  useDirector(state);

  useEffect(() => {
    if (state) sound.configure(state.sound);
  }, [state?.sound]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => sound.onChange(() => setAudioReady(sound.unlocked)), []);

  // screen shake & light flashes requested by effects
  useEffect(() => {
    let t = 0;
    return fxBus.on((fx) => {
      if (fx.type === 'shake') setShakeKey((k) => k + 1);
      if (fx.type === 'lights') {
        setLights(true);
        window.clearTimeout(t);
        t = window.setTimeout(() => setLights(false), fx.ms ?? 2000);
      }
    });
  }, []);

  // hide the cursor & controls when idle
  useEffect(() => {
    const wake = () => {
      setIdle(false);
      window.clearTimeout(idleTimer.current);
      idleTimer.current = window.setTimeout(() => setIdle(true), 2500);
    };
    wake();
    window.addEventListener('mousemove', wake);
    return () => {
      window.removeEventListener('mousemove', wake);
      window.clearTimeout(idleTimer.current);
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 3000);
  }, []);

  const send = useCallback(
    (action: HostAction) => {
      if (!isOperator) {
        setHelp(true);
        return;
      }
      void operator.send(action).then((res) => {
        if (!res.ok && res.error) showToast(res.error);
      });
    },
    [isOperator, operator, showToast],
  );

  const ctx = useMemo(() => shortcutContext(state), [state]);
  useShortcuts(ctx, {
    send,
    askName: () => (isOperator ? setPrompt({ kind: 'name' }) : setHelp(true)),
    askOffer: () => (isOperator ? setPrompt({ kind: 'offer' }) : setHelp(true)),
    toggleHelp: () => setHelp((h) => !h),
    toggleFullscreen,
  }, !prompt);

  const firstInteraction = () => {
    if (!sound.unlocked) {
      void sound.unlock();
      if (!document.fullscreenElement) toggleFullscreen();
    }
  };

  const bg = backgroundFor(state);
  const round = state?.round ?? null;
  let sceneKey = 'loading';
  let scene: React.ReactNode = null;
  if (state) {
    if (state.phase === 'welcome' || !round) {
      sceneKey = 'welcome';
      scene = <Welcome code={code} eventTitle={state.eventTitle} familyName={state.familyName} showJoin={!state.hostConnected} />;
    } else if (state.phase === 'intro') {
      sceneKey = `intro-${round.id}`;
      scene = <Intro name={round.contestant} number={round.number} />;
    } else if (state.phase === 'reveal') {
      sceneKey = `reveal-${round.id}`;
      scene = <Reveal round={round} />;
    } else if (state.phase === 'results') {
      sceneKey = `results-${round.id}`;
      scene = <Results round={round} />;
    } else {
      sceneKey = `board-${round.id}`;
      scene = <Board state={state} />;
    }
  }

  // curtains whenever a new contestant steps up (but not on first load)
  const [wipe, setWipe] = useState(0);
  const lastRoundId = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (!state) return;
    const id = state.round?.id ?? null;
    if (lastRoundId.current !== undefined && id && id !== lastRoundId.current) setWipe((w) => w + 1);
    lastRoundId.current = id;
  }, [state]);

  if (missing) return <GameMissing code={code} />;
  return (
    <Stage className={idle ? 'hide-cursor' : ''}>
      <div className="absolute inset-0" onClick={firstInteraction} onDoubleClick={toggleFullscreen}>
        <div key={shakeKey} className={`absolute inset-0 ${shakeKey ? 'screen-shake' : ''}`}>
          <Background dim={bg.dim} rays={bg.rays} beams={bg.beams} parols={bg.parols} tint={bg.tint} flash={lights} />
          <Particles opacity={bg.particles} />
          <AnimatePresence>
            {state ? (
              <motion.div key={sceneKey} className="absolute inset-0" exit={{ opacity: 0 }} transition={{ duration: 0.6 }}>
                {scene}
              </motion.div>
            ) : (
              <motion.div
                key="loading"
                className="absolute inset-0 flex items-center justify-center font-display text-[64px] text-gold-200"
                animate={{ opacity: [0.4, 1, 0.4] }}
                transition={{ duration: 1.6, repeat: Infinity }}
                exit={{ opacity: 0, transition: { duration: 0.3 } }}
              >
                Inihahanda ang entablado…
              </motion.div>
            )}
          </AnimatePresence>
          <FxLayer />
        </div>

        <AnimatePresence>{wipe > 0 && <motion.div key={wipe} exit={{ opacity: 0 }}><CurtainWipe /></motion.div>}</AnimatePresence>

        {/* setup hints — only visible until the operator clicks once */}
        {!audioReady && (
          <div
            className="absolute left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-8 py-3 text-[26px] font-bold text-white/90"
            style={{ bottom: 120, zIndex: 90 }}
          >
            🔈 I-click ang screen para sa tunog at fullscreen
          </div>
        )}
        {!connected && state && (
          <div className="absolute flex items-center gap-3 rounded-full bg-black/60 px-5 py-2 text-[22px] text-white/80" style={{ right: 24, bottom: 20, zIndex: 90 }}>
            <span className="h-3 w-3 animate-pulse rounded-full bg-red-500" /> Reconnecting…
          </div>
        )}
        {isOperator && !idle && (
          <div className="absolute rounded-full bg-black/50 px-4 py-1 text-[18px] text-green-300" style={{ left: 24, bottom: 18, zIndex: 90 }}>
            ⌨ Keyboard control on · press ? for shortcuts
          </div>
        )}
        {!idle && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              toggleFullscreen();
            }}
            className="absolute rounded-xl bg-black/50 px-4 py-2 text-[22px] text-white/80 hover:bg-black/70"
            style={{ right: 24, top: 100, zIndex: 95 }}
          >
            ⛶ Fullscreen
          </button>
        )}

        <AnimatePresence>
          {help && (
            <HelpOverlay
              key="help"
              isOperator={isOperator}
              status={operator.status}
              onClose={() => setHelp(false)}
              onPin={(pin) => {
                storePin(code, pin);
                setOperatorPin(pin);
              }}
              onLogout={() => {
                storePin(code, null);
                setOperatorPin(null);
              }}
            />
          )}
          {prompt && (
            <PromptOverlay
              key="prompt"
              kind={prompt.kind}
              onCancel={() => setPrompt(null)}
              onSubmit={(value) => {
                setPrompt(null);
                if (prompt.kind === 'name') send({ type: 'round:new', contestant: value });
                else send({ type: 'offer:set', amount: Number(value.replace(/[^\d]/g, '')) || 0 });
              }}
            />
          )}
        </AnimatePresence>
        {toast && (
          <div className="absolute left-1/2 -translate-x-1/2 rounded-2xl bg-red-700/90 px-8 py-3 text-[26px] font-bold" style={{ top: 30, zIndex: 99 }}>
            {toast}
          </div>
        )}
      </div>
    </Stage>
  );
}

function HelpOverlay({
  isOperator,
  status,
  onClose,
  onPin,
  onLogout,
}: {
  isOperator: boolean;
  status: string;
  onClose: () => void;
  onPin: (pin: string) => void;
  onLogout: () => void;
}) {
  const [pin, setPin] = useState('');
  return (
    <motion.div
      className="absolute inset-0 flex items-center justify-center bg-black/75"
      style={{ zIndex: 98 }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div className="w-[1200px] rounded-3xl gold-border p-10" onClick={(e) => e.stopPropagation()}>
        <div className="mb-6 flex items-center justify-between">
          <h2 className="font-display text-[54px] text-gold-300">Keyboard shortcuts</h2>
          <button className="text-[30px] text-white/70" onClick={onClose}>
            ✕
          </button>
        </div>
        {isOperator ? (
          <div className="grid grid-cols-2 gap-x-10 gap-y-2 text-[22px]">
            {SHORTCUT_HELP.map(([k, d]) => (
              <div key={k} className="flex gap-4">
                <span className="w-[230px] shrink-0 font-mono font-bold text-gold-200">{k}</span>
                <span className="text-white/85">{d}</span>
              </div>
            ))}
            <button className="col-span-2 mt-4 justify-self-start text-[20px] text-white/60 underline" onClick={onLogout}>
              Turn off keyboard control on this screen
            </button>
          </div>
        ) : (
          <form
            className="flex flex-col gap-5 text-[26px]"
            onSubmit={(e) => {
              e.preventDefault();
              if (pin) onPin(pin);
            }}
          >
            <p className="text-white/85">
              To run the whole show from this computer's keyboard (no phone needed), enter the host PIN. Otherwise use the host
              controller on your phone.
            </p>
            <div className="flex gap-4">
              <input
                autoFocus
                type="password"
                inputMode="numeric"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
                className="w-[300px] rounded-xl bg-white/10 px-5 py-3 text-[34px] tracking-[0.4em] text-white outline-none ring-2 ring-gold-400/60"
                placeholder="PIN"
              />
              <button type="submit" className="rounded-xl bg-gold-400 px-8 font-display text-[30px] text-wine-900">
                Enable
              </button>
            </div>
            {(status === 'denied' || status === 'locked') && (
              <p className="text-red-300">{status === 'locked' ? 'Too many attempts — wait a moment.' : 'Wrong PIN.'}</p>
            )}
          </form>
        )}
      </div>
    </motion.div>
  );
}

function PromptOverlay({ kind, onSubmit, onCancel }: { kind: 'name' | 'offer'; onSubmit: (v: string) => void; onCancel: () => void }) {
  const [value, setValue] = useState('');
  return (
    <motion.form
      className="absolute left-1/2 flex -translate-x-1/2 items-center gap-4 rounded-2xl gold-border px-6 py-4"
      style={{ bottom: 40, zIndex: 97 }}
      initial={{ y: 80, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 80, opacity: 0 }}
      onClick={(e) => e.stopPropagation()}
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(value.trim());
      }}
    >
      <span className="font-display text-[30px] text-gold-200">{kind === 'name' ? 'Pangalan:' : 'Alok ₱'}</span>
      <input
        autoFocus
        value={value}
        inputMode={kind === 'offer' ? 'numeric' : 'text'}
        onChange={(e) => setValue(kind === 'offer' ? e.target.value.replace(/[^\d]/g, '') : e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onCancel();
        }}
        className="w-[420px] rounded-xl bg-white/10 px-4 py-2 text-[32px] text-white outline-none"
      />
      <span className="text-[18px] text-white/60">Enter ↵ · Esc</span>
    </motion.form>
  );
}
