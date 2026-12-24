/**
 * End-to-end smoke test: plays a full round against a running server, as the
 * host controller and as a TV display, and checks that the display never
 * receives prize contents before they are revealed.
 *
 *   npm run dev            (in one terminal)
 *   npm run smoke          (in another)  — or: GAME_URL=http://localhost:3000 HOST_PIN=1225 npm run smoke
 *
 * WARNING: this resets the game history on the server it talks to.
 */
import { io } from 'socket.io-client';
import type { ActionResult, HostAction, HostState, PublicState } from '../shared/types';

const URL = process.env.GAME_URL ?? 'http://localhost:3000';
const PIN = process.env.HOST_PIN ?? '1225';

let failures = 0;
function check(cond: unknown, msg: string) {
  if (cond) console.log('  ✓', msg);
  else {
    failures++;
    console.log('  ✗', msg);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  console.log(`Smoke test against ${URL}\n`);
  const displayStates: PublicState[] = [];
  let hostState: HostState | null = null;

  const display = io(URL, { transports: ['websocket'] });
  display.on('state', (s: PublicState) => displayStates.push(s));
  const host = io(`${URL}/host`, { auth: { pin: PIN }, transports: ['websocket'] });
  host.on('hostState', (s: HostState) => (hostState = s));

  await new Promise<void>((resolve, reject) => {
    host.on('connect', () => resolve());
    host.on('connect_error', (e) => reject(e));
  });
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
  const bad = io(`${URL}/host`, { auth: { pin: '0000' }, transports: ['websocket'], reconnection: false });
  const badResult = await new Promise<string>((resolve) => {
    bad.on('connect', () => resolve('connected'));
    bad.on('connect_error', (e) => resolve(e.message));
  });
  bad.close();
  check(badResult === 'INVALID_PIN' || badResult.startsWith('LOCKED'), `wrong PIN is rejected (${badResult})`);
  check(!!hostState, 'host receives full state');

  console.log('\nRound setup');
  check((await send({ type: 'game:reset' })).ok, 'reset game');
  check((await send({ type: 'settings:update', patch: { bayongCount: 4, assignmentMode: 'random' } })).ok, 'set 4 bayongs');
  check(!(await send({ type: 'decision:propose', choice: 'pera' })).ok, 'cannot decide before a round exists');
  check((await send({ type: 'round:new', contestant: 'Tita Marites' })).ok, 'new contestant');
  await waitFor(() => latest()?.phase === 'intro');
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

  check((await send({ type: 'game:reset' })).ok, 'reset game (clean up)');
  check((await send({ type: 'settings:update', patch: { bayongCount: 3 } })).ok, 'restore 3 bayongs');

  display.close();
  host.close();
  console.log(failures === 0 ? '\n🎉 All checks passed.' : `\n❌ ${failures} check(s) failed.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
