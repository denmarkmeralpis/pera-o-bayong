import { useRef, useState } from 'react';
import { CATEGORIES, CATEGORY_META, MAX_BAYONGS, MIN_BAYONGS, peso } from '../../shared/constants';
import type { Prize, PrizeCategory } from '../../shared/types';
import PrizeArt from '../components/PrizeArt';
import { uploadFile } from '../lib/connection';
import { useHost } from './HostApp';
import { Btn, Card, Field, Modal, Segmented, Toggle, inputCls, useUi } from './ui';

type Draft = Omit<Prize, 'id'> & { id?: string };

const EMPTY: Draft = { name: '', value: 0, category: 'regular', image: null, message: '', active: true };

function PrizeForm({ initial, onClose }: { initial: Draft; onClose: () => void }) {
  const { state, act, pin } = useHost();
  const ui = useUi();
  const [d, setD] = useState<Draft>(initial);
  const [valueText, setValueText] = useState(String(initial.value));
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadFile(file, state.code, pin);
      set('image', url);
    } catch (err) {
      ui.toast((err as Error).message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const prize = { ...d, value: Number(valueText) || 0 };
        const res = d.id
          ? await act({ type: 'prize:update', prize: prize as Prize }, 'Prize saved')
          : await act({ type: 'prize:create', prize }, 'Prize added');
        if (res.ok) onClose();
      }}
    >
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="flex h-28 w-28 shrink-0 items-center justify-center rounded-2xl border-2 border-dashed border-gold-400/50 bg-black/30"
        >
          {uploading ? <span className="animate-pulse text-sm">Uploading…</span> : <PrizeArt image={d.image} category={d.category} size={96} />}
        </button>
        <div className="flex flex-col gap-2">
          <Btn className="min-h-10 text-sm" onClick={() => fileRef.current?.click()}>
            📷 {d.image ? 'Change photo' : 'Upload photo'}
          </Btn>
          {d.image && (
            <Btn tone="ghost" className="min-h-10 text-sm" onClick={() => set('image', null)}>
              Remove photo
            </Btn>
          )}
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
        </div>
      </div>
      <Field label="Prize name">
        <input className={inputCls} required maxLength={60} value={d.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Isang Kilong Bigas" />
      </Field>
      <Field label="Value (₱)">
        <input className={inputCls} inputMode="numeric" value={valueText} onChange={(e) => setValueText(e.target.value.replace(/\D/g, '').slice(0, 9))} />
      </Field>
      <Field label="Category">
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <button
              type="button"
              key={c}
              onClick={() => set('category', c as PrizeCategory)}
              className={`rounded-full px-3 py-2 text-sm font-bold transition ${d.category === c ? 'ring-2 ring-white' : 'opacity-60'}`}
              style={{ background: CATEGORY_META[c].color, color: CATEGORY_META[c].text }}
            >
              {CATEGORY_META[c].label}
            </button>
          ))}
        </div>
      </Field>
      <Field label="Reveal message" hint="Shown under the prize when it's revealed.">
        <textarea className={`${inputCls} min-h-20`} maxLength={160} value={d.message} onChange={(e) => set('message', e.target.value)} placeholder="e.g. Walang Pasko kung walang kanin!" />
      </Field>
      <Toggle checked={d.active} onChange={(v) => set('active', v)} label="Include in random draws" />
      <Btn tone="gold" big type="submit" disabled={uploading}>
        {d.id ? 'Save prize' : 'Add prize'}
      </Btn>
    </form>
  );
}

function RoundSetup() {
  const { state, act } = useHost();
  const s = state.settings;
  const prizes = state.prizes;
  const active = prizes.filter((p) => p.active).length;
  const manual = Array.from({ length: s.bayongCount }, (_, i) => s.manualAssignment[i] ?? null);

  return (
    <Card title="Next round setup">
      <div className="flex flex-col gap-4">
        <Field label="Number of bayongs">
          <div className="flex items-center gap-3">
            <Btn big disabled={s.bayongCount <= MIN_BAYONGS} onClick={() => act({ type: 'settings:update', patch: { bayongCount: s.bayongCount - 1 } })}>
              −
            </Btn>
            <div className="w-16 text-center font-display text-4xl">{s.bayongCount}</div>
            <Btn big disabled={s.bayongCount >= MAX_BAYONGS} onClick={() => act({ type: 'settings:update', patch: { bayongCount: s.bayongCount + 1 } })}>
              +
            </Btn>
          </div>
        </Field>
        <Field label="Prize assignment">
          <Segmented
            value={s.assignmentMode}
            onChange={(v) => act({ type: 'settings:update', patch: { assignmentMode: v } })}
            options={[
              { value: 'random', label: '🎲 Random' },
              { value: 'manual', label: '✋ Manual' },
            ]}
          />
        </Field>
        {s.assignmentMode === 'random' ? (
          <Toggle
            checked={s.guaranteeBigPrize}
            onChange={(v) => act({ type: 'settings:update', patch: { guaranteeBigPrize: v } })}
            label="Always include at least one Jackpot/Cash prize"
          />
        ) : (
          <div className="grid gap-2">
            {manual.map((id, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-wine-600 font-display">{i + 1}</span>
                <select
                  className={inputCls}
                  value={id ?? ''}
                  onChange={(e) => {
                    const next = [...manual];
                    next[i] = e.target.value || null;
                    void act({ type: 'assignment:set', slots: next });
                  }}
                >
                  <option value="">🎲 Random prize</option>
                  {prizes.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {peso(p.value)}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        )}
        <p className="rounded-xl bg-black/25 p-3 text-xs text-white/60">
          {active} active prize{active === 1 ? '' : 's'}.{' '}
          {s.assignmentMode === 'random' && active < s.bayongCount && 'Fewer prizes than bayongs — some prizes will repeat. '}
          Changes apply when the next contestant starts; a round in progress keeps its prizes.
        </p>
      </div>
    </Card>
  );
}

export default function PrizesTab() {
  const { state, act } = useHost();
  const ui = useUi();
  const [editing, setEditing] = useState<Draft | null>(null);
  const prizes = [...state.prizes].sort((a, b) => b.value - a.value);

  return (
    <div className="flex flex-col gap-3">
      <RoundSetup />
      <Card
        title={`Prizes (${state.prizes.length})`}
        right={
          <Btn tone="gold" className="min-h-10 text-sm" onClick={() => setEditing({ ...EMPTY })}>
            + Add prize
          </Btn>
        }
      >
        <div className="flex flex-col gap-2">
          {prizes.map((p) => {
            const meta = CATEGORY_META[p.category];
            return (
              <div key={p.id} className={`flex items-center gap-3 rounded-2xl bg-black/25 p-2 ${p.active ? '' : 'opacity-45'}`}>
                <PrizeArt image={p.image} category={p.category} size={52} />
                <button className="min-w-0 flex-1 text-left" onClick={() => setEditing({ ...p })}>
                  <div className="truncate font-bold">{p.name}</div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-bold text-gold-200">{peso(p.value)}</span>
                    <span className="rounded-full px-2 py-0.5" style={{ background: meta.color, color: meta.text }}>
                      {meta.label}
                    </span>
                  </div>
                </button>
                <button
                  className={`rounded-full px-2 py-1 text-xs font-bold ${p.active ? 'bg-pine-600' : 'bg-white/10'}`}
                  onClick={() => act({ type: 'prize:update', prize: { ...p, active: !p.active } })}
                  title="Include in random draws"
                >
                  {p.active ? 'ON' : 'OFF'}
                </button>
                <button
                  className="h-9 w-9 rounded-full bg-white/10"
                  aria-label="Delete prize"
                  onClick={async () => {
                    const ok = await ui.confirm({ title: `Delete “${p.name}”?`, confirm: 'Delete', tone: 'red' });
                    if (ok) void act({ type: 'prize:delete', id: p.id });
                  }}
                >
                  🗑
                </button>
              </div>
            );
          })}
          {prizes.length === 0 && <p className="py-6 text-center text-white/50">No prizes yet. Add some, or restore the samples.</p>}
        </div>
        <Btn
          tone="ghost"
          className="mt-4 w-full text-sm"
          onClick={async () => {
            const ok = await ui.confirm({
              title: 'Restore the sample prizes?',
              body: 'This replaces your prize list with the 11 built-in sample prizes.',
              confirm: 'Restore samples',
              tone: 'red',
            });
            if (ok) void act({ type: 'prizes:restoreSamples' }, 'Sample prizes restored');
          }}
        >
          ↺ Restore sample prizes
        </Btn>
      </Card>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit prize' : 'New prize'}>
        {editing && <PrizeForm key={editing.id ?? 'new'} initial={editing} onClose={() => setEditing(null)} />}
      </Modal>
    </div>
  );
}
