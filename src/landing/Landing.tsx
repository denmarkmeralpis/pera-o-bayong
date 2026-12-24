import { useEffect, useState } from 'react';
import { GAME_CODE_LENGTH, parseGameCode } from '../../shared/constants';
import Bayong from '../components/Bayong';
import LoadingScreen from '../components/LoadingScreen';
import { Btn, Card, Field, inputCls } from '../host/ui';
import { createGame, gameExists } from '../lib/connection';
import { storePin } from '../lib/pin';

type Screen = 'host' | 'display';

interface HomeInfo {
  homeUrl: string;
  homeQr: string;
  onlyGame: string | null;
}

function openGame(screen: Screen, code: string) {
  window.location.assign(`/${screen}/${code}`);
}

function CreateGame() {
  const [familyName, setFamilyName] = useState('');
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Card title="🎄 Create a game">
      <form
        className="flex flex-col gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          try {
            const code = await createGame(familyName, pin);
            storePin(code, pin);
            openGame('host', code);
          } catch (err) {
            setError((err as Error).message);
            setBusy(false);
          }
        }}
      >
        <Field label="Family name" hint="Shown as “… presents” on the TV. You can leave it empty.">
          <input
            className={inputCls}
            maxLength={60}
            value={familyName}
            onChange={(e) => setFamilyName(e.target.value)}
            placeholder="e.g. Pamilya Santos"
          />
        </Field>
        <Field label="Host PIN" hint="4 to 8 digits. You need it to control the game from another device.">
          <input
            className={`${inputCls} tracking-[0.3em]`}
            inputMode="numeric"
            autoComplete="off"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
          />
        </Field>
        {error && <p className="text-sm font-bold text-red-300">{error}</p>}
        <Btn tone="gold" big type="submit" disabled={busy || pin.length < 4}>
          Create game
        </Btn>
      </form>
    </Card>
  );
}

function JoinGame({ initialCode, screen }: { initialCode: string; screen?: Screen }) {
  const [text, setText] = useState(initialCode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const code = parseGameCode(text);

  const join = async (target: Screen) => {
    if (!code) return;
    setBusy(true);
    setError(null);
    try {
      if (await gameExists(code)) return openGame(target, code);
      setError(`There is no game with the code ${code}.`);
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  };

  return (
    <Card title="🎟️ Join a game">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void join(screen ?? 'host');
        }}
      >
        <Field label="Game code" hint="The host sees it at the top of the controller.">
          <input
            className={`${inputCls} text-center font-mono text-3xl! uppercase tracking-[0.4em]`}
            maxLength={GAME_CODE_LENGTH}
            autoFocus={!!screen}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            value={text}
            onChange={(e) => setText(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
          />
        </Field>
        {error && <p className="text-sm font-bold text-red-300">{error}</p>}
        <div className="grid grid-cols-2 gap-3">
          <Btn tone={screen === 'display' ? 'gold' : 'dark'} big disabled={busy || !code} onClick={() => void join('display')}>
            📺 TV
          </Btn>
          <Btn tone={screen === 'display' ? 'dark' : 'gold'} big disabled={busy || !code} onClick={() => void join('host')}>
            📱 Host
          </Btn>
        </div>
        <p className="text-xs text-white/50">TV: the computer connected to the TV or projector. Host: your phone, with the host PIN.</p>
      </form>
    </Card>
  );
}

/** Home page. With `screen` (a /host or /display link without a code) it goes straight to the only game, if there is just one. */
export default function Landing({ screen }: { screen?: Screen }) {
  const [info, setInfo] = useState<HomeInfo | null>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    fetch('/api/join')
      .then((r) => r.json())
      .then((data: HomeInfo) => {
        if (screen && data.onlyGame) {
          window.location.replace(`/${screen}/${data.onlyGame}`);
          return;
        }
        setInfo(data);
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, [screen]);

  if (!loaded) return <LoadingScreen />;
  return (
    <div className="host-bg flex min-h-full flex-col items-center justify-center gap-8 px-6 py-10">
      <div className="flex items-end gap-4">
        {[1, 2, 3].map((n, i) => (
          <div key={n} className="float-y" style={{ animationDelay: `${i * 0.4}s` }}>
            <Bayong width={i === 1 ? 120 : 96} number={n} variant={i} glow={i === 1} />
          </div>
        ))}
      </div>
      <div className="text-center">
        <h1 className="font-display text-5xl gold-fill sm:text-7xl">PERA O BAYONG?</h1>
        <p className="font-script text-3xl font-bold text-white/90">Family Christmas Edition</p>
      </div>
      <div className="grid w-full max-w-3xl items-start gap-4 sm:grid-cols-2">
        <JoinGame initialCode={info?.onlyGame ?? ''} screen={screen} />
        <CreateGame />
      </div>
      {info && (
        <div className="host-card flex flex-col items-center gap-4 p-5 sm:flex-row">
          <img src={info.homeQr} alt="QR code for this page" className="h-36 w-36 rounded-2xl" />
          <div className="text-center sm:text-left">
            <div className="font-display text-xl text-gold-300">Open this page on a phone</div>
            <div className="mt-1 break-all font-mono text-sm text-white/80">{info.homeUrl}</div>
            <div className="mt-3 text-xs text-white/50">All devices must be on the same Wi-Fi.</div>
          </div>
        </div>
      )}
    </div>
  );
}
