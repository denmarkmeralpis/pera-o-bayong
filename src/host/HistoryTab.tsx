import { CATEGORY_META, peso } from '../../shared/constants';
import { Amount } from '../components/Peso';
import { useHost } from './HostApp';
import { Card } from './ui';

export default function HistoryTab() {
  const { state } = useHost();
  const history = [...state.game.history].sort((a, b) => b.at - a.at);
  const cash = history.reduce((s, h) => s + h.cashPaid, 0);
  const prizes = history.reduce((s, h) => s + h.prizePaid, 0);
  const total = cash + prizes;
  const budget = state.settings.budget;
  const remaining = budget - total;
  const pct = budget > 0 ? Math.min(100, (total / budget) * 100) : 0;
  const peraCount = history.filter((h) => h.decision === 'pera').length;
  const wiseCount = history.filter((h) => (h.decision === 'pera' ? (h.finalOffer ?? 0) >= h.prizeValue : h.prizeValue >= (h.finalOffer ?? 0))).length;

  return (
    <div className="flex flex-col gap-3">
      <Card title="💸 Christmas party budget">
        <div className="grid grid-cols-2 gap-3 text-center">
          <div className="rounded-2xl bg-black/25 p-3">
            <div className="text-xs font-bold uppercase tracking-wider text-white/50">PERA payouts</div>
            <div className="font-display text-2xl text-pine-400">{<Amount value={cash} />}</div>
          </div>
          <div className="rounded-2xl bg-black/25 p-3">
            <div className="text-xs font-bold uppercase tracking-wider text-white/50">Bayong prizes</div>
            <div className="font-display text-2xl text-wine-400">{<Amount value={prizes} />}</div>
          </div>
          <div className="rounded-2xl bg-black/25 p-3">
            <div className="text-xs font-bold uppercase tracking-wider text-white/50">Total spent</div>
            <div className="font-display text-2xl">{<Amount value={total} />}</div>
          </div>
          <div className="rounded-2xl bg-black/25 p-3">
            <div className="text-xs font-bold uppercase tracking-wider text-white/50">Remaining</div>
            <div className={`font-display text-2xl ${remaining < 0 ? 'text-red-400' : 'text-gold-300'}`}>{<Amount value={remaining} />}</div>
          </div>
        </div>
        <div className="mt-3 h-4 overflow-hidden rounded-full bg-black/40">
          <div
            className={`h-full rounded-full ${remaining < 0 ? 'bg-red-500' : pct > 80 ? 'bg-amber-400' : 'bg-pine-400'}`}
            style={{ width: `${remaining < 0 ? 100 : pct}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-white/50">
          Budget {peso(budget)} (change it in Settings). {history.length} round{history.length === 1 ? '' : 's'} played · {peraCount} PERA ·{' '}
          {history.length - peraCount} BAYONG · {wiseCount} wise choice{wiseCount === 1 ? '' : 's'}.
        </p>
      </Card>

      <Card title="📒 Game history">
        {history.length === 0 ? (
          <p className="py-6 text-center text-white/50">No finished rounds yet.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {history.map((h) => {
              const meta = CATEGORY_META[h.prizeCategory];
              return (
                <div key={h.id} className="rounded-2xl bg-black/25 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="mr-2 text-xs text-white/50">#{h.number}</span>
                      <span className="font-display text-lg">{h.contestant}</span>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-xs font-extrabold ${h.decision === 'pera' ? 'bg-pine-600' : 'bg-wine-600'}`}>
                      {h.decision === 'pera' ? 'PERA' : 'BAYONG'}
                    </span>
                  </div>
                  <div className="mt-1 grid grid-cols-2 gap-x-3 text-xs text-white/70">
                    <span>Bayong #{h.selectedNumber}</span>
                    <span>Final offer: {h.finalOffer !== null ? peso(h.finalOffer) : '—'}</span>
                    <span className="col-span-2">
                      Inside: <b>{h.prizeName}</b> ({peso(h.prizeValue)}){' '}
                      <span className="rounded px-1" style={{ background: meta.color, color: meta.text }}>
                        {meta.label}
                      </span>
                    </span>
                    <span className="col-span-2 text-gold-200">
                      Won: <b>{h.wonLabel}</b> · cost {peso(h.cashPaid + h.prizePaid)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
