import { useEffect, useRef, useState } from 'react';
import { SOUND_LABELS } from '../../shared/constants';
import { SOUND_KEYS, type SoundKey } from '../../shared/types';
import { deleteGame, uploadFile } from '../lib/connection';
import { SHORTCUT_HELP } from '../lib/shortcuts';
import { sound } from '../lib/sound';
import { useHost } from './HostApp';
import { Btn, Card, Field, Toggle, inputCls, useUi } from './ui';

function EventSettings() {
  const { state, act } = useHost();
  const s = state.settings;
  const [eventTitle, setEventTitle] = useState(s.eventTitle);
  const [familyName, setFamilyName] = useState(s.familyName);
  const [countdown, setCountdown] = useState(String(s.countdownSeconds));
  const [budget, setBudget] = useState(String(s.budget));
  const dirty =
    eventTitle !== s.eventTitle || familyName !== s.familyName || countdown !== String(s.countdownSeconds) || budget !== String(s.budget);
  return (
    <Card title="🎄 Event">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void act(
            {
              type: 'settings:update',
              patch: { eventTitle, familyName, countdownSeconds: Number(countdown), budget: Number(budget) },
            },
            'Settings saved',
          );
        }}
      >
        <Field label="Event title (shown on the title screen)">
          <input className={inputCls} maxLength={60} value={eventTitle} onChange={(e) => setEventTitle(e.target.value)} />
        </Field>
        <Field label="Family name" hint="Shown as “… presents” on the title screen. Leave empty to hide.">
          <input className={inputCls} maxLength={60} value={familyName} onChange={(e) => setFamilyName(e.target.value)} placeholder="e.g. Pamilya Santos" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Countdown (seconds)">
            <input className={inputCls} inputMode="numeric" value={countdown} onChange={(e) => setCountdown(e.target.value.replace(/\D/g, '').slice(0, 3))} />
          </Field>
          <Field label="Party budget (₱)">
            <input className={inputCls} inputMode="numeric" value={budget} onChange={(e) => setBudget(e.target.value.replace(/\D/g, '').slice(0, 9))} />
          </Field>
        </div>
        <Btn tone="gold" type="submit" disabled={!dirty}>
          Save
        </Btn>
      </form>
    </Card>
  );
}

function PinSettings() {
  const { act, adoptPin } = useHost();
  const [pin, setPin] = useState('');
  return (
    <Card title="🔑 Host PIN">
      <form
        className="flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          const res = await act({ type: 'settings:update', patch: { pin } }, 'PIN changed');
          if (res.ok) {
            adoptPin(pin);
            setPin('');
          }
        }}
      >
        <input
          className={`${inputCls} tracking-[0.3em]`}
          inputMode="numeric"
          placeholder="New PIN"
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
        />
        <Btn tone="gold" type="submit" disabled={pin.length < 4} className="shrink-0">
          Change
        </Btn>
      </form>
      <p className="mt-2 text-xs text-white/50">Use 4–8 digits. Anyone opening the host controller needs this PIN. This phone stays logged in.</p>
    </Card>
  );
}

function ConnectInfo() {
  const { state } = useHost();
  const [qr, setQr] = useState<{ hostQr: string; displayQr: string } | null>(null);
  const n = state.network;
  useEffect(() => {
    fetch(`/api/join/${state.code}`)
      .then((r) => r.json())
      .then(setQr)
      .catch(() => {});
  }, [state.code, n.hostUrl]);
  return (
    <Card title="📡 Connect devices">
      <div className="mb-3 rounded-xl bg-black/20 p-3 text-center">
        <div className="text-xs font-bold uppercase tracking-wider text-gold-200/80">Game code</div>
        <div className="font-mono text-4xl font-bold tracking-[0.3em] text-gold-300">{state.code}</div>
        <div className="mt-1 break-words text-xs text-white/50">Open {n.homeUrl} on any device and type this code.</div>
      </div>
      <div className="grid grid-cols-2 gap-3 text-center text-xs">
        <div>
          {qr && <img src={qr.hostQr} alt="Host QR" className="mx-auto w-full max-w-40 rounded-xl" />}
          <div className="mt-1 font-bold text-gold-200">Host controller</div>
          <div className="break-all text-white/60">{n.hostUrl}</div>
        </div>
        <div>
          {qr && <img src={qr.displayQr} alt="Display QR" className="mx-auto w-full max-w-40 rounded-xl" />}
          <div className="mt-1 font-bold text-gold-200">TV display</div>
          <div className="break-all text-white/60">{n.displayUrl}</div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-white/50">
        <span>📺 {state.connections.displays} display(s) · 📱 {state.connections.hosts} controller(s)</span>
        <a href={`/display/${state.code}`} target="_blank" rel="noreferrer" className="ml-auto rounded-xl bg-white/10 px-3 py-2 font-bold text-white">
          Open TV display ↗
        </a>
      </div>
      {n.addresses.length > 1 && <p className="mt-2 text-xs text-white/40">Other addresses: {n.addresses.slice(1).join(', ')}</p>}
    </Card>
  );
}

function SoundRow({ k }: { k: SoundKey }) {
  const { state, act, pin } = useHost();
  const ui = useUi();
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const custom = state.settings.sound.custom;
  const has = !!custom[k];

  const setCustom = (url: string | null) => {
    const next = { ...custom };
    if (url) next[k] = url;
    else delete next[k];
    return act({ type: 'settings:update', patch: { sound: { ...state.settings.sound, custom: next } } });
  };

  return (
    <div className="flex items-center gap-2 rounded-xl bg-black/20 p-2">
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-bold">{SOUND_LABELS[k]}</div>
        <div className="text-xs text-white/40">{has ? 'Custom sound' : 'Built-in'}</div>
      </div>
      <button
        className="h-9 rounded-lg bg-white/10 px-2 text-xs"
        onClick={async () => {
          await sound.unlock();
          sound.play(k, { duration: 2.5, force: true });
        }}
        title="Play on this phone"
      >
        ▶ Here
      </button>
      <button className="h-9 rounded-lg bg-white/10 px-2 text-xs" onClick={() => act({ type: 'fx', fx: 'sound', sound: k })} title="Play on the TV">
        📺 TV
      </button>
      <button className="h-9 rounded-lg bg-white/10 px-2 text-xs" disabled={busy} onClick={() => ref.current?.click()}>
        {busy ? '…' : '⬆'}
      </button>
      {has && (
        <button className="h-9 rounded-lg bg-white/10 px-2 text-xs" onClick={() => void setCustom(null)} title="Use built-in sound">
          ✕
        </button>
      )}
      <input
        ref={ref}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          setBusy(true);
          try {
            const url = await uploadFile(file, state.code, pin);
            await setCustom(url);
          } catch (err) {
            ui.toast((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      />
    </div>
  );
}

function SoundSettings() {
  const { state, act } = useHost();
  const snd = state.settings.sound;
  const [vol, setVol] = useState(snd.volume);
  useEffect(() => setVol(snd.volume), [snd.volume]);
  const [open, setOpen] = useState(false);
  return (
    <Card title="🔊 Sound (plays on the TV)">
      <Toggle checked={snd.enabled} onChange={(v) => act({ type: 'settings:update', patch: { sound: { ...snd, enabled: v } } })} label="Sound effects on" />
      <Field label={`Volume ${Math.round(vol * 100)}%`}>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={vol}
          className="w-full accent-[#f5c542]"
          onChange={(e) => setVol(Number(e.target.value))}
          onPointerUp={() => act({ type: 'settings:update', patch: { sound: { ...snd, volume: vol } } })}
          onKeyUp={() => act({ type: 'settings:update', patch: { sound: { ...snd, volume: vol } } })}
        />
      </Field>
      <button className="mt-2 text-sm font-bold text-gold-300" onClick={() => setOpen((o) => !o)}>
        {open ? '▾' : '▸'} Custom sound effects ({Object.keys(snd.custom).length} uploaded)
      </button>
      {open && (
        <div className="mt-2 flex flex-col gap-2">
          <p className="text-xs text-white/50">All sounds are built in. Upload an MP3/WAV/OGG to replace any of them.</p>
          {SOUND_KEYS.map((k) => (
            <SoundRow key={k} k={k} />
          ))}
        </div>
      )}
    </Card>
  );
}

function Shortcuts() {
  const [open, setOpen] = useState(false);
  return (
    <Card title="⌨️ Keyboard shortcuts">
      <p className="text-xs text-white/60">
        Running everything from one laptop? These keys work on this page, and on the TV display after pressing <b>?</b> there and entering the PIN.
      </p>
      <button className="mt-2 text-sm font-bold text-gold-300" onClick={() => setOpen((o) => !o)}>
        {open ? '▾ Hide' : '▸ Show'} shortcuts
      </button>
      {open && (
        <div className="mt-2 grid gap-1 text-xs">
          {SHORTCUT_HELP.map(([k, d]) => (
            <div key={k} className="flex gap-3">
              <span className="w-32 shrink-0 font-mono font-bold text-gold-200">{k}</span>
              <span className="text-white/75">{d}</span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function DangerZone({ logout }: { logout: () => void }) {
  const { state, act, pin } = useHost();
  const ui = useUi();
  return (
    <Card title="⚠️ Reset">
      <div className="grid gap-2">
        <Btn
          tone="dark"
          disabled={!state.game.round}
          onClick={async () => {
            const ok = await ui.confirm({ title: 'Reset the current round?', body: 'Same contestant, freshly drawn prizes.', confirm: 'Reset round', tone: 'red' });
            if (ok) void act({ type: 'round:reset' });
          }}
        >
          ↺ Reset current round
        </Btn>
        <Btn
          tone="red"
          onClick={async () => {
            const ok = await ui.confirm({
              title: 'Reset the ENTIRE game?',
              body: 'Clears the current round and all game history / budget tracking. Prizes and settings are kept. (Undo can still bring it back.)',
              confirm: 'Reset everything',
              tone: 'red',
            });
            if (ok) void act({ type: 'game:reset' }, 'Game reset');
          }}
        >
          🧨 Reset entire game
        </Btn>
        <Btn
          tone="red"
          onClick={async () => {
            const ok = await ui.confirm({
              title: `Delete game ${state.code}?`,
              body: 'Deletes this game for everyone: prizes, settings, history and uploaded files. This can’t be undone.',
              confirm: 'Delete game',
              tone: 'red',
            });
            if (!ok) return;
            try {
              await deleteGame(state.code, pin);
              window.location.assign('/');
            } catch (err) {
              ui.toast((err as Error).message);
            }
          }}
        >
          🗑️ Delete this game
        </Btn>
        <Btn tone="ghost" onClick={logout}>
          Log out of this controller
        </Btn>
      </div>
    </Card>
  );
}

export default function SettingsTab({ logout }: { logout: () => void }) {
  return (
    <div className="flex flex-col gap-3">
      <ConnectInfo />
      <EventSettings />
      <SoundSettings />
      <PinSettings />
      <Shortcuts />
      <DangerZone logout={logout} />
    </div>
  );
}
