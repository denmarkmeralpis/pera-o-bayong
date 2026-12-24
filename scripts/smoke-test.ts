/**
 * End-to-end smoke test against a running server. It creates its own temporary
 * games, plays a full round in one of them as host and TV, and checks that
 *  - the TV never receives prize contents before they are revealed
 *  - the other games are not affected in any way
 * The temporary games are deleted at the end; existing games are not touched.
 *
 *   npm run dev            (in one terminal)
 *   npm run smoke          (in another)  — or: GAME_URL=http://localhost:3000 npm run smoke
 */
import { io, type Socket } from 'socket.io-client';
import type { ActionResult, FxEvent, HostAction, HostState, PublicState } from '../shared/types';

const URL = process.env.GAME_URL ?? 'http://localhost:3000';
const PIN = '2468';
const OTHER_PIN = '1357';

/** Temporary games created by this run, with their PINs. */
const created = new Map<string, string>();

let failures = 0;
function check(cond: unknown, msg: string) {
  if (cond) console.log('  ✓', msg);
  else {
    failures++;
    console.log('  ✗', msg);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function createGame(familyName: string, pin: string) {
  const res = await fetch(`${URL}/api/games`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ familyName, pin }),
  });
  const data = (await res.json()) as { code?: string; error?: string };
  if (data.code) created.set(data.code, pin);
  return { status: res.status, code: data.code ?? '', error: data.error };
}

async function deleteGame(code: string, pin: string) {
  const res = await fetch(`${URL}/api/games/${code}`, { method: 'DELETE', headers: { 'x-host-pin': pin } });
  if (res.ok) created.delete(code);
  return res.status;
}

async function upload(code: string, pin: string) {
  const form = new FormData();
  form.append('file', new Blob(['<svg xmlns="http://www.w3.org/2000/svg"/>'], { type: 'image/svg+xml' }), 'test.svg');
  const res = await fetch(`${URL}/api/games/${code}/upload`, { method: 'POST', body: form, headers: { 'x-host-pin': pin } });
  const data = (await res.json()) as { url?: string };
  return { status: res.status, url: data.url ?? '' };
}

const openHost = (game: string, pin: string) => io(`${URL}/host`, { auth: { game, pin }, transports: ['websocket'], forceNew: true });
const openDisplay = (game: string) => io(URL, { auth: { game }, transports: ['websocket'], forceNew: true });

/** Tries to connect once and reports 'connected' or the server's error. */
async function tryConnect(socket: Socket): Promise<string> {
  const result = await new Promise<string>((resolve) => {
    socket.on('connect', () => resolve('connected'));
    socket.on('connect_error', (e) => resolve(e.message));
  });
  socket.close();
  return result;
}

async function main() {
  console.log(`Smoke test against ${URL}\n`);

  console.log('Creating games');
  const a = await createGame('Pamilya A', PIN);
  const b = await createGame('Pamilya B', OTHER_PIN);
  const locked = await createGame('Pamilya C', PIN);
  check(a.status === 201 && b.status === 201 && locked.status === 201, `created games ${a.code}, ${b.code} and ${locked.code}`);
  const badPin = await createGame('No PIN', '12');
  check(badPin.status === 400 && !badPin.code, `a bad PIN can't create a game (${badPin.error})`);
  check((await fetch(`${URL}/api/join/${a.code.toLowerCase()}`)).ok, 'codes also work in lower case');

  const displayStates: PublicState[] = [];
  let hostState: HostState | null = null;
  const display = openDisplay(a.code);
  display.on('state', (s: PublicState) => displayStates.push(s));
  const host = openHost(a.code, PIN);
  host.on('hostState', (s: HostState) => (hostState = s));

  // Game B stays open and idle the whole time: nothing from game A may reach it.
  const otherPublic: PublicState[] = [];
  const otherHostStates: HostState[] = [];
  const otherFx: FxEvent[] = [];
  const aFx: FxEvent[] = [];
  display.on('fx', (fx: FxEvent) => aFx.push(fx));
  const otherDisplay = openDisplay(b.code);
  otherDisplay.on('state', (s: PublicState) => otherPublic.push(s));
  otherDisplay.on('fx', (fx: FxEvent) => otherFx.push(fx));
  const otherHost = openHost(b.code, OTHER_PIN);
  otherHost.on('hostState', (s: HostState) => otherHostStates.push(s));

  await Promise.all(
    [host, otherHost, display, otherDisplay].map(
      (socket) =>
        new Promise<void>((resolve, reject) => {
          socket.on('connect', () => resolve());
          socket.on('connect_error', (e) => reject(e));
        }),
    ),
  );
  await sleep(300);

  const send = (action: HostAction) =>
    new Promise<ActionResult>((resolve) => host.emit('action', action, (r: ActionResult) => resolve(r)));
  const latest = () => displayStates[displayStates.length - 1];
  const waitFor = async (pred: () => boolean, ms = 15000) => {
    const t = Date.now();
    while (!pred()) {
      if (Date.now() - t > ms) return false;
      await sleep(50);
    }
    return true;
  };

  console.log('Authentication');
  const badResult = await tryConnect(openHost(a.code, '0000'));
  check(badResult === 'INVALID_PIN', `wrong PIN is rejected (${badResult})`);
  check((await tryConnect(openHost(b.code, PIN))) === 'INVALID_PIN', "game A's PIN is rejected on game B");
  check((await tryConnect(openHost('ZZZZZ', PIN))) === 'GAME_NOT_FOUND', 'host: unknown game is refused');
  check((await tryConnect(openDisplay('../state'))) === 'GAME_NOT_FOUND', 'TV: unknown game is refused');
  for (let i = 0; i < 5; i++) await tryConnect(openHost(locked.code, '0000'));
  check((await tryConnect(openHost(locked.code, PIN))).startsWith('LOCKED:'), 'five wrong PINs lock a game');
  check((await tryConnect(openHost(a.code, PIN))) === 'connected', 'other games are not locked');
  check(hostState!.code === a.code && hostState!.settings.familyName === 'Pamilya A', 'host receives the full state of its own game');
  check(hostState!.connections.hosts === 1 && hostState!.connections.displays === 1, 'only its own devices are counted');

  console.log('\nUploads');
  check((await upload(a.code, OTHER_PIN)).status === 401, "another game's PIN can't upload");
  const file = await upload(a.code, PIN);
  check(file.status === 200 && (await fetch(URL + file.url)).ok, `the right PIN can (${file.url})`);

  await sleep(200);
  const otherBefore = { public: otherPublic.length, host: otherHostStates.length };

  console.log('\nRound setup');
  check((await send({ type: 'settings:update', patch: { bayongCount: 4, assignmentMode: 'random' } })).ok, 'set 4 bayongs');
  check(!(await send({ type: 'decision:propose', choice: 'pera' })).ok, 'cannot decide before a round exists');
  check((await send({ type: 'round:new', contestant: 'Tita Marites' })).ok, 'new contestant');
  await waitFor(() => latest()?.phase === 'intro');
  await send({ type: 'fx', fx: 'confetti' });
  check(latest()?.round?.contestant === 'Tita Marites', 'display shows contestant');
  check(latest()?.round?.slots.length === 4, 'display has 4 bayongs');
  const secret = hostState!.game.round!.slots.map((s) => s.prize);
  check(secret.every((p) => !!p.name), 'host can see the hidden prizes');

  console.log('\nChoosing');
  check(!(await send({ type: 'bayong:lock', index: 1 })).ok, 'cannot lock during intro');
  check((await send({ type: 'phase:choose' })).ok, 'show bayongs');
  check((await send({ type: 'bayong:point', index: 2 })).ok, 'point at #3');
  check((await send({ type: 'bayong:lock', index: 1 })).ok, 'lock #2');
  check(!(await send({ type: 'bayong:lock', index: 3 })).ok, 'cannot lock twice');
  check((await send({ type: 'phase:offer' })).ok, 'start offers');

  console.log('\nNegotiation');
  check(!(await send({ type: 'decision:propose', choice: 'pera' })).ok, 'PERA needs an offer first');
  check((await send({ type: 'offer:set', amount: 500 })).ok, 'offer ₱500');
  check((await send({ type: 'offer:adjust', delta: 100 })).ok, 'offer +₱100');
  await waitFor(() => latest()?.round?.offer === 600);
  check(latest()?.round?.offer === 600, 'display shows ₱600');
  check((await send({ type: 'offer:final', value: true })).ok, 'final offer');
  check(!(await send({ type: 'bayong:revealOther', index: 1 })).ok, 'cannot open the contestant’s own bayong');
  check((await send({ type: 'bayong:revealOther', index: 0 })).ok, 'open bayong #1');
  await waitFor(() => latest()?.round?.reveal?.stage === 'shake');
  check(latest()?.round?.reveal?.prize === null, 'no prize data while the bayong is still closed');
  await waitFor(() => latest()?.round?.reveal?.stage === 'open');
  check(latest()?.round?.reveal?.prize?.name === secret[0].name, 'prize arrives exactly at the open stage');
  check(latest()?.round?.slots[0].prize?.name === secret[0].name, 'slot #1 now public');
  check((await send({ type: 'reveal:close' })).ok, 'close quick reveal');

  console.log('\nDecision');
  check((await send({ type: 'decision:propose', choice: 'pera' })).ok, 'propose PERA');
  check(latest()?.round?.pendingDecision === 'pera' || (await waitFor(() => latest()?.round?.pendingDecision === 'pera')), 'display asks “sigurado ka na ba?”');
  check((await send({ type: 'decision:cancel' })).ok, 'cancel');
  check((await send({ type: 'decision:propose', choice: 'pera' })).ok, 'propose PERA again');
  check((await send({ type: 'decision:confirm' })).ok, 'confirm PERA');
  await waitFor(() => latest()?.phase === 'decision');
  check(hostState!.game.history.length === 1, 'history entry recorded');
  check(hostState!.game.history[0].cashPaid === 600, 'cash payout tracked (₱600)');
  check(latest()?.round?.outcome === null, 'outcome stays hidden until the reveal');

  console.log('\nCinematic reveal (≈10s)');
  check((await send({ type: 'reveal:chosen' })).ok, 'start reveal');
  const stages = new Set<string>();
  const t0 = Date.now();
  await waitFor(() => {
    const st = latest()?.round?.reveal?.stage;
    if (st) stages.add(st);
    return st === 'open';
  }, 20000);
  console.log(`    stages seen: ${[...stages].join(' → ')} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  check(['darken', 'spotlight', 'shake', 'glow', 'count3', 'count2', 'count1', 'open'].every((s) => stages.has(s)), 'all reveal stages broadcast');
  const out = latest()?.round?.outcome;
  check(out?.prizeName === secret[1].name, 'outcome matches the prize fixed at round start');
  check(!!out?.reaction.headline, `reaction: “${out?.reaction.headline}”`);

  console.log('\nWrap-up');
  check((await send({ type: 'reveal:all' })).ok, 'reveal all');
  await waitFor(() => !!latest()?.round?.slots.every((s) => s.revealed));
  check(latest()?.round?.slots.every((s, i) => s.prize?.name === secret[i].name), 'all prizes match the original assignment');
  check((await send({ type: 'results:show' })).ok, 'show results');
  check((await send({ type: 'undo' })).ok, 'undo');
  await waitFor(() => latest()?.phase === 'reveal');
  check(latest()?.phase === 'reveal', 'undo went back to the reveal');
  check((await send({ type: 'results:show' })).ok, 'show results again');

  console.log('\nPrivacy audit of every display update');
  let leaks = 0;
  for (const s of displayStates) {
    const r = s.round;
    if (!r) continue;
    for (const slot of r.slots) if (!slot.revealed && slot.prize) leaks++;
    if (r.reveal && r.reveal.stage !== 'open' && r.reveal.prize) leaks++;
    if (!r.chosenRevealed && r.outcome) leaks++;
    if (JSON.stringify(s).includes('"pin"')) leaks++;
  }
  check(leaks === 0, `${displayStates.length} display updates, ${leaks} leaks`);

  console.log('\nThe other game');
  check(aFx.length === 1 && otherFx.length === 0, 'effects only play on their own TV');
  check(
    otherPublic.length === otherBefore.public && otherHostStates.length === otherBefore.host,
    'no updates arrived while game A was played',
  );
  const other = otherHostStates[otherHostStates.length - 1];
  check(other.game.phase === 'welcome' && other.game.round === null && other.game.history.length === 0, 'its state is unchanged');

  console.log('\nDeleting a game');
  let hostTold = false;
  let displayTold = false;
  host.on('game:deleted', () => (hostTold = true));
  display.on('game:deleted', () => (displayTold = true));
  check((await deleteGame(a.code, OTHER_PIN)) === 401, "another game's PIN can't delete it");
  check((await deleteGame(a.code, PIN)) === 200, 'the right PIN can');
  await waitFor(() => hostTold && displayTold && !host.connected && !display.connected, 3000);
  check(hostTold && displayTold && !host.connected && !display.connected, 'its host and TV are told and disconnected');
  check((await fetch(`${URL}/api/join/${a.code}`)).status === 404, 'its links stop working');
  check((await fetch(URL + file.url)).status !== 200 || !(await fetch(URL + file.url)).headers.get('content-type')?.includes('svg'), 'its uploads are gone');
  check(otherHost.connected && otherDisplay.connected, 'the other game keeps running');

  display.close();
  host.close();
  otherDisplay.close();
  otherHost.close();
}

/** The locked game can only be deleted once its PIN lock has run out. */
async function cleanUp() {
  const until = Date.now() + 25_000;
  while (created.size > 0 && Date.now() < until) {
    for (const [code, pin] of created) await deleteGame(code, pin);
    if (created.size > 0) await sleep(1000);
  }
  check(created.size === 0, 'temporary games deleted');
}

main()
  .catch((err) => {
    console.error(err);
    failures++;
  })
  .then(cleanUp)
  .then(() => {
    console.log(failures === 0 ? '\n🎉 All checks passed.' : `\n❌ ${failures} check(s) failed.`);
    process.exit(failures === 0 ? 0 : 1);
  });
