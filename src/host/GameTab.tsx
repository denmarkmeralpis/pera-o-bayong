import { useEffect, useState } from 'react';
import { Amount } from '../components/Peso';
import { CATEGORY_META, peso } from '../../shared/constants';
import type { Countdown, FxType, Phase, Round } from '../../shared/types';
import PrizeArt from '../components/PrizeArt';
import { clock } from '../lib/clock';
import { useHost } from './HostApp';
import { Btn, Card, inputCls, useUi } from './ui';

const STEPS: { phase: Phase; label: string }[] = [
  { phase: 'welcome', label: 'Title' },
  { phase: 'intro', label: 'Intro' },
  { phase: 'choose', label: 'Pili' },
  { phase: 'offer', label: 'Alok' },
  { phase: 'decision', label: 'Desisyon' },
  { phase: 'reveal', label: 'Reveal' },
  { phase: 'results', label: 'Resulta' },
];

function PhaseStepper({ phase }: { phase: Phase }) {
  const idx = STEPS.findIndex((s) => s.phase === phase);
  return (
    <div className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto px-1">
      {STEPS.map((s, i) => (
        <div
          key={s.phase}
          className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${
            i === idx ? 'bg-gold-400 text-wine-950' : i < idx ? 'bg-pine-600/60 text-white/80' : 'bg-white/10 text-white/40'
          }`}
        >
          {s.label}
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------

function NewContestant({ label = 'Introduce contestant ▶' }: { label?: string }) {
  const { act } = useHost();
  const [name, setName] = useState('');
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        const res = await act({ type: 'round:new', contestant: name });
        if (res.ok) setName('');
      }}
    >
      <input className={`${inputCls} text-lg`} placeholder="Contestant name (e.g. Tita Marites)" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
      <Btn tone="gold" big type="submit">
        {label}
      </Btn>
    </form>
  );
}

function SecretPrizes({ round }: { round: Round }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!show) return;
    const t = setTimeout(() => setShow(false), 45_000);
    return () => clearTimeout(t);
  }, [show]);
  return (
    <Card
      title="🔒 Lihim na laman"
      right={
        <Btn tone={show ? 'red' : 'dark'} className="min-h-9 text-sm" onClick={() => setShow((s) => !s)}>
          {show ? 'Hide' : '👁 Show'}
        </Btn>
      }
    >
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {round.slots.map((slot, i) => {
          const meta = CATEGORY_META[slot.prize.category];
          const chosen = round.selected === i;
          return (
            <div
              key={i}
              className={`flex items-center gap-2 rounded-xl p-2 ${chosen ? 'bg-gold-400/20 ring-2 ring-gold-400' : 'bg-black/25'} ${slot.revealed ? 'opacity-60' : ''}`}
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-wine-600 font-display text-white">{i + 1}</span>
              {show || slot.revealed ? (
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold">{slot.prize.name}</div>
                  <div className="flex items-center gap-1 text-xs">
                    <span className="font-bold text-gold-200">{peso(slot.prize.value)}</span>
                    <span className="rounded px-1" style={{ background: meta.color, color: meta.text }}>
                      {meta.label}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex-1 text-sm tracking-widest text-white/30">••••••</div>
              )}
              {slot.revealed && <span className="text-xs">✅</span>}
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-white/40">Only you can see this. It hides itself after 45 seconds.</p>
    </Card>
  );
}

function useRemaining(c: Countdown) {
  const calc = () => (c.running && c.endsAt ? Math.max(0, c.endsAt - clock.now()) : c.remainingMs);
  const [ms, setMs] = useState(calc);
  useEffect(() => {
    setMs(calc());
    if (!c.running) return;
    const t = setInterval(() => setMs(calc()), 200);
    return () => clearInterval(t);
  }, [c]); // eslint-disable-line react-hooks/exhaustive-deps
  return ms;
}

function CountdownControls() {
  const { state, act } = useHost();
  const c = state.game.countdown;
  const ms = useRemaining(c);
  const [custom, setCustom] = useState('');
  return (
    <Card title="⏱ Countdown">
      <div className="flex items-center gap-3">
        <div className={`w-24 text-center font-display text-5xl ${ms <= 5000 && c.running ? 'text-red-400' : 'text-white'}`}>{Math.ceil(ms / 1000)}</div>
        <div className="grid flex-1 grid-cols-2 gap-2">
          <Btn tone={c.running ? 'red' : 'green'} big onClick={() => act({ type: c.running ? 'countdown:pause' : 'countdown:start' })}>
            {c.running ? '❚❚ Pause' : '▶ Start'}
          </Btn>
          <Btn big onClick={() => act({ type: 'countdown:reset' })}>
            ↺ Reset
          </Btn>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {[10, 15, 30, 60].map((s) => (
          <Btn key={s} className={`min-h-9 text-sm ${c.duration === s ? 'ring-2 ring-gold-400' : ''}`} onClick={() => act({ type: 'countdown:duration', seconds: s })}>
            {s}s
          </Btn>
        ))}
        <form
          className="flex gap-1"
          onSubmit={(e) => {
            e.preventDefault();
            if (custom) void act({ type: 'countdown:duration', seconds: Number(custom) });
            setCustom('');
          }}
        >
          <input className={`${inputCls} w-20 py-1.5`} inputMode="numeric" placeholder="sec" value={custom} onChange={(e) => setCustom(e.target.value.replace(/\D/g, '').slice(0, 3))} />
          <Btn type="submit" className="min-h-9 text-sm">
            Set
          </Btn>
        </form>
      </div>
      {!c.visible && <p className="mt-2 text-xs text-white/40">The timer appears on the TV when you press Start.</p>}
    </Card>
  );
}

const FX: { fx: FxType; label: string }[] = [
  { fx: 'confetti', label: '🎉 Confetti' },
  { fx: 'fireworks', label: '🎆 Fireworks' },
  { fx: 'drumroll', label: '🥁 Drumroll' },
  { fx: 'applause', label: '👏 Applause' },
  { fx: 'sad', label: '😂 Wah-wah' },
  { fx: 'shake', label: '💥 Shake' },
  { fx: 'lights', label: '💡 Lights' },
  { fx: 'spotlight', label: '🔦 Spotlight' },
  { fx: 'coins', label: '🪙 Coins' },
  { fx: 'horn', label: '📯 Horn' },
];

function EffectsPanel() {
  const { act } = useHost();
  return (
    <Card title="✨ Effects on TV">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {FX.map((f) => (
          <Btn key={f.fx} className="min-h-11 text-sm" onClick={() => act({ type: 'fx', fx: f.fx })}>
            {f.label}
          </Btn>
        ))}
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------------------

function OfferControls({ round }: { round: Round }) {
  const { act, askOffer } = useHost();
  const ui = useUi();
  const [custom, setCustom] = useState('');
  const offer = round.offer;
  const pending = round.pendingDecision;
  const quickOpen = round.reveal?.kind === 'quick';
  const busy = !!round.reveal && round.reveal.stage !== 'open';

  if (pending) {
    return (
      <Card title="Kumpirmahin ang desisyon" className="ring-2 ring-gold-400">
        <p className="text-center text-lg">
          {round.contestant} picks{' '}
          <span className={`font-display text-3xl ${pending === 'pera' ? 'text-pine-400' : 'text-wine-400'}`}>{pending === 'pera' ? 'PERA' : 'BAYONG'}</span>
          {pending === 'pera' && <span className="block font-display text-2xl text-gold-300"><Amount value={offer} /></span>}
        </p>
        <p className="mt-1 text-center text-xs text-white/50">The TV is asking “SIGURADO KA NA BA?”</p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Btn big tone="ghost" onClick={() => act({ type: 'decision:cancel' })}>
            ✕ Not yet
          </Btn>
          <Btn big tone="gold" onClick={() => act({ type: 'decision:confirm' })}>
            🔒 LOCK IT IN
          </Btn>
        </div>
      </Card>
    );
  }

  const others = round.slots.map((s, i) => ({ s, i })).filter(({ i }) => i !== round.selected);

  return (
    <>
      <Card title="💰 Cash offer">
        <div className="mb-3 text-center font-display text-6xl text-white">{offer === null ? '₱ —' : <Amount value={offer} />}</div>
        <div className="grid grid-cols-3 gap-2">
          {[50, 100, 500].map((d) => (
            <Btn key={d} tone="green" big onClick={() => act({ type: 'offer:adjust', delta: d })}>
              <span className="whitespace-nowrap">+₱{d}</span>
            </Btn>
          ))}
          {[50, 100, 500].map((d) => (
            <Btn key={-d} tone="dark" onClick={() => act({ type: 'offer:adjust', delta: -d })} disabled={!offer}>
              <span className="whitespace-nowrap">−₱{d}</span>
            </Btn>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {[100, 200, 300, 500, 1000, 1500, 2000].map((v) => (
            <Btn key={v} className="min-h-9 text-sm" onClick={() => act({ type: 'offer:set', amount: v })}>
              {peso(v)}
            </Btn>
          ))}
        </div>
        <form
          className="mt-3 flex gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!custom) return askOffer();
            const res = await act({ type: 'offer:set', amount: Number(custom) });
            if (res.ok) setCustom('');
          }}
        >
          <input className={`${inputCls} text-lg`} inputMode="numeric" placeholder="Custom amount ₱" value={custom} onChange={(e) => setCustom(e.target.value.replace(/\D/g, '').slice(0, 8))} />
          <Btn tone="gold" type="submit" className="shrink-0">
            Set offer
          </Btn>
        </form>
        <Btn
          className={`mt-3 w-full ${round.finalOffer ? 'ring-2 ring-red-400' : ''}`}
          tone={round.finalOffer ? 'red' : 'dark'}
          big
          onClick={() => act({ type: 'offer:final', value: !round.finalOffer })}
        >
          {round.finalOffer ? '🔥 HULING ALOK is ON — tap to cancel' : '🔥 Mark as HULING ALOK (final offer)'}
        </Btn>
      </Card>

      <Card title="🎁 Open another bayong">
        {quickOpen && (
          <Btn tone="gold" className="mb-3 w-full" onClick={() => act({ type: 'reveal:close' })}>
            {busy ? '⏭ Skip to the prize' : '✓ Close reveal & continue'}
          </Btn>
        )}
        <div className="grid grid-cols-5 gap-2">
          {others.map(({ s, i }) => (
            <Btn
              key={i}
              big
              disabled={s.revealed || busy}
              tone={s.revealed ? 'ghost' : 'dark'}
              onClick={async () => {
                const ok = await ui.confirm({
                  title: `Open Bayong #${i + 1}?`,
                  body: `The audience will see what's inside (${s.prize.name}, ${peso(s.prize.value)}).`,
                  confirm: 'Open it!',
                });
                if (ok) void act({ type: 'bayong:revealOther', index: i });
              }}
            >
              {s.revealed ? '✓' : `#${i + 1}`}
            </Btn>
          ))}
        </div>
      </Card>

      <Card title="⚖️ Desisyon ng kalahok">
        <div className="grid grid-cols-2 gap-3">
          <Btn tone="green" big className="min-h-24 font-display text-3xl" disabled={!offer || busy} onClick={() => act({ type: 'decision:propose', choice: 'pera' })}>
            PERA
            <span className="block font-body text-sm font-bold">{offer ? peso(offer) : 'make an offer first'}</span>
          </Btn>
          <Btn tone="red" big className="min-h-24 font-display text-3xl" disabled={busy} onClick={() => act({ type: 'decision:propose', choice: 'bayong' })}>
            BAYONG
            <span className="block font-body text-sm font-bold">#{(round.selected ?? 0) + 1}</span>
          </Btn>
        </div>
        <p className="mt-2 text-xs text-white/40">You'll be asked to confirm before it locks.</p>
      </Card>
    </>
  );
}

function PhaseControls() {
  const { state, act } = useHost();
  const ui = useUi();
  const g = state.game;
  const r = g.round;

  if (g.phase === 'welcome' || !r) {
    return (
      <Card title="🎄 Next contestant">
        <NewContestant />
        <p className="mt-2 text-xs text-white/40">
          Prizes are drawn {state.settings.assignmentMode === 'manual' ? 'from your manual assignment' : 'randomly'} for {state.settings.bayongCount} bayongs when you start.
        </p>
      </Card>
    );
  }

  switch (g.phase) {
    case 'intro':
      return (
        <Card title="Contestant intro">
          <Btn tone="gold" big className="w-full" onClick={() => act({ type: 'phase:choose' })}>
            Show the bayongs ▶
          </Btn>
        </Card>
      );
    case 'choose':
      return (
        <Card title={r.locked ? `Bayong #${(r.selected ?? 0) + 1} is locked 🔒` : 'Aling bayong?'}>
          {!r.locked ? (
            <>
              <p className="mb-2 text-xs text-white/50">Tap the contestant's pick (it wiggles on TV), then lock it.</p>
              <div className="grid grid-cols-5 gap-2">
                {r.slots.map((_, i) => (
                  <Btn key={i} big tone={r.tentative === i ? 'gold' : 'dark'} className="text-2xl" onClick={() => act({ type: 'bayong:point', index: r.tentative === i ? null : i })}>
                    {i + 1}
                  </Btn>
                ))}
              </div>
              <Btn
                tone="gold"
                big
                className="mt-3 w-full"
                disabled={r.tentative === null}
                onClick={async () => {
                  if (r.tentative === null) return;
                  const ok = await ui.confirm({ title: `Lock Bayong #${r.tentative + 1}?`, body: 'This cannot be changed for this round (except with Undo).', confirm: 'Lock it' });
                  if (ok) void act({ type: 'bayong:lock', index: r.tentative });
                }}
              >
                🔒 {r.tentative === null ? 'Pick a bayong first' : `Lock Bayong #${r.tentative + 1}`}
              </Btn>
            </>
          ) : (
            <Btn tone="gold" big className="w-full" onClick={() => act({ type: 'phase:offer' })}>
              Start the negotiation ▶
            </Btn>
          )}
        </Card>
      );
    case 'offer':
      return <OfferControls round={r} />;
    case 'decision':
      return (
        <Card title={`Desisyon: ${r.decision === 'pera' ? `PERA ${peso(r.offer)}` : 'BAYONG'}`}>
          <Btn tone="gold" big className="min-h-24 w-full font-display text-2xl" onClick={() => act({ type: 'reveal:chosen' })}>
            🎁 REVEAL BAYONG #{(r.selected ?? 0) + 1}
          </Btn>
          <p className="mt-2 text-xs text-white/40">Starts the cinematic reveal: lights down, spotlight, shake, 3-2-1, open!</p>
        </Card>
      );
    case 'reveal': {
      const open = r.reveal?.stage === 'open';
      const hidden = r.slots.filter((s) => !s.revealed).length;
      return (
        <Card title={open ? '🎉 Revealed!' : `Revealing… (${r.reveal?.stage ?? ''})`}>
          {!open ? (
            <Btn big className="w-full" onClick={() => act({ type: 'reveal:skip' })}>
              ⏭ Skip animation
            </Btn>
          ) : (
            <div className="grid gap-3">
              {r.outcome && (
                <div className="rounded-2xl bg-black/30 p-3 text-center">
                  <div className="font-display text-2xl text-gold-300">{r.outcome.reaction.headline}</div>
                  <div className="text-sm text-white/70">
                    Won: <b>{r.outcome.wonLabel}</b> ({peso(r.outcome.wonValue)})
                  </div>
                </div>
              )}
              <Btn big disabled={hidden === 0 || !!r.revealAllAt} onClick={() => act({ type: 'reveal:all' })}>
                👀 Reveal all remaining ({hidden})
              </Btn>
              <Btn tone="gold" big onClick={() => act({ type: 'results:show' })}>
                Show results ▶
              </Btn>
            </div>
          )}
        </Card>
      );
    }
    case 'results': {
      const hidden = r.slots.filter((s) => !s.revealed).length;
      return (
        <Card title="🏁 Results on screen">
          {hidden > 0 && (
            <Btn className="mb-3 w-full" onClick={() => act({ type: 'reveal:all' })}>
              👀 Reveal remaining bayongs ({hidden})
            </Btn>
          )}
          <NewContestant label="Next contestant ▶" />
        </Card>
      );
    }
    default:
      return null;
  }
}

function RoundHeader({ round }: { round: Round }) {
  const { act } = useHost();
  const ui = useUi();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(round.contestant);
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-gold-300 to-gold-600 font-display text-2xl text-wine-900">{round.number}</div>
      {editing ? (
        <form
          className="flex flex-1 gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            const res = await act({ type: 'round:rename', contestant: name });
            if (res.ok) setEditing(false);
          }}
        >
          <input autoFocus className={inputCls} value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
          <Btn tone="gold" type="submit">
            Save
          </Btn>
        </form>
      ) : (
        <button
          className="min-w-0 flex-1 text-left"
          onClick={() => {
            setName(round.contestant);
            setEditing(true);
          }}
        >
          <div className="text-xs font-bold uppercase tracking-widest text-gold-200/70">Kalahok ✎</div>
          <div className="truncate font-display text-2xl">{round.contestant}</div>
        </button>
      )}
      {!editing && (
        <Btn
          tone="ghost"
          className="min-h-9 text-xs"
          onClick={async () => {
            const ok = await ui.confirm({
              title: 'Reset this round?',
              body: `${round.contestant} starts over with freshly drawn prizes. (Undo can bring the old round back.)`,
              confirm: 'Reset round',
              tone: 'red',
            });
            if (ok) void act({ type: 'round:reset' });
          }}
        >
          ↺ Reset round
        </Btn>
      )}
    </div>
  );
}

export default function GameTab() {
  const { state, act } = useHost();
  const ui = useUi();
  const g = state.game;
  const r = g.round;
  const showCountdown = r && (g.phase === 'choose' || g.phase === 'offer');

  return (
    <div className="flex flex-col gap-3">
      <Card>
        <PhaseStepper phase={g.phase} />
        {r && (
          <div className="mt-3">
            <RoundHeader key={r.id} round={r} />
          </div>
        )}
      </Card>

      <PhaseControls />
      {showCountdown && <CountdownControls />}
      {r && <SecretPrizes round={r} />}
      {r && r.slots.some((s) => s.revealed) && (
        <Card title="Opened so far">
          <div className="flex flex-wrap gap-2">
            {r.slots.map((s, i) =>
              s.revealed ? (
                <div key={i} className="flex items-center gap-2 rounded-xl bg-black/25 p-2 text-sm">
                  <PrizeArt image={s.prize.image} category={s.prize.category} size={32} />#{i + 1} {s.prize.name} · {peso(s.prize.value)}
                </div>
              ) : null,
            )}
          </div>
        </Card>
      )}
      <EffectsPanel />

      {g.phase !== 'welcome' && (
        <Btn
          tone="ghost"
          onClick={async () => {
            const ok = await ui.confirm({
              title: 'Back to the title screen?',
              body: r && !r.decision ? 'The current round has not finished — it will be abandoned.' : 'The TV shows the Pera o Bayong title screen.',
              confirm: 'Go to title',
            });
            if (ok) void act({ type: 'game:title' });
          }}
        >
          🏠 Back to title screen
        </Btn>
      )}
    </div>
  );
}
