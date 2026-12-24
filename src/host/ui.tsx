import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

type Tone = 'gold' | 'red' | 'green' | 'ghost' | 'dark' | 'blue';

const TONES: Record<Tone, string> = {
  gold: 'bg-gradient-to-b from-gold-300 to-gold-500 text-wine-950 shadow-[0_4px_0_#7d5606] active:shadow-none active:translate-y-[4px]',
  red: 'bg-gradient-to-b from-wine-400 to-wine-600 text-white shadow-[0_4px_0_#4a0610] active:shadow-none active:translate-y-[4px]',
  green: 'bg-gradient-to-b from-pine-400 to-pine-600 text-white shadow-[0_4px_0_#04281a] active:shadow-none active:translate-y-[4px]',
  blue: 'bg-gradient-to-b from-sky-500 to-sky-700 text-white shadow-[0_4px_0_#0c3a5c] active:shadow-none active:translate-y-[4px]',
  dark: 'bg-white/10 text-white border border-white/15 active:bg-white/20',
  ghost: 'bg-transparent text-white/80 border border-white/20 active:bg-white/10',
};

export function Btn({
  children,
  tone = 'dark',
  className = '',
  disabled,
  onClick,
  type = 'button',
  big,
  title,
}: {
  children: ReactNode;
  tone?: Tone;
  className?: string;
  disabled?: boolean;
  onClick?: () => void;
  type?: 'button' | 'submit';
  big?: boolean;
  title?: string;
}) {
  return (
    <button
      type={type}
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`select-none rounded-2xl font-bold transition-[transform,box-shadow,background] disabled:pointer-events-none disabled:opacity-35 ${
        big ? 'min-h-16 px-5 text-xl' : 'min-h-12 px-4 text-base'
      } ${TONES[tone]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Card({ title, children, className = '', right }: { title?: ReactNode; children: ReactNode; className?: string; right?: ReactNode }) {
  return (
    <section className={`host-card p-4 ${className}`}>
      {(title || right) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {title && <h3 className="font-display text-lg tracking-wide text-gold-300">{title}</h3>}
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 py-1">
      <span className="text-sm text-white/85">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-8 w-14 shrink-0 rounded-full transition ${checked ? 'bg-pine-500' : 'bg-white/20'}`}
      >
        <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${checked ? 'left-7' : 'left-1'}`} />
      </button>
    </label>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex rounded-2xl bg-black/30 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`flex-1 rounded-xl px-3 py-2 text-sm font-bold transition ${
            value === o.value ? 'bg-gold-400 text-wine-950' : 'text-white/70'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-bold uppercase tracking-wider text-gold-200/80">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-white/50">{hint}</span>}
    </label>
  );
}

export const inputCls =
  'w-full rounded-xl border border-white/15 bg-black/30 px-3 py-3 text-base text-white outline-none placeholder:text-white/30 focus:border-gold-400';

// ---------------------------------------------------------------------------
// Toasts & confirmation dialogs
// ---------------------------------------------------------------------------

interface ConfirmOpts {
  title: string;
  body?: ReactNode;
  confirm?: string;
  tone?: Tone;
}

interface UiApi {
  toast: (msg: string, kind?: 'error' | 'ok') => void;
  confirm: (opts: ConfirmOpts) => Promise<boolean>;
}

const UiContext = createContext<UiApi>({ toast: () => {}, confirm: async () => true });

export function useUi() {
  return useContext(UiContext);
}

export function UiProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<{ id: number; msg: string; kind: 'error' | 'ok' }[]>([]);
  const [dialog, setDialog] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null);

  const toast = useCallback((msg: string, kind: 'error' | 'ok' = 'error') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  }, []);

  const confirm = useCallback((opts: ConfirmOpts) => new Promise<boolean>((resolve) => setDialog({ ...opts, resolve })), []);

  const close = (v: boolean) => {
    dialog?.resolve(v);
    setDialog(null);
  };

  return (
    <UiContext.Provider value={{ toast, confirm }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-3 z-[100] flex flex-col items-center gap-2 px-3">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ y: -30, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ opacity: 0 }}
              className={`pointer-events-auto max-w-md rounded-2xl px-4 py-3 text-sm font-bold shadow-xl ${
                t.kind === 'error' ? 'bg-red-600 text-white' : 'bg-pine-500 text-white'
              }`}
            >
              {t.msg}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <AnimatePresence>
        {dialog && (
          <motion.div
            className="fixed inset-0 z-[90] flex items-end justify-center bg-black/70 p-4 sm:items-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => close(false)}
          >
            <motion.div
              className="w-full max-w-md rounded-3xl border border-gold-400/40 bg-wine-900 p-6 shadow-2xl"
              initial={{ y: 60 }}
              animate={{ y: 0 }}
              exit={{ y: 60 }}
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="font-display text-2xl text-gold-300">{dialog.title}</h3>
              {dialog.body && <div className="mt-2 text-white/80">{dialog.body}</div>}
              <div className="mt-6 grid grid-cols-2 gap-3">
                <Btn tone="ghost" big onClick={() => close(false)}>
                  Cancel
                </Btn>
                <Btn tone={dialog.tone ?? 'gold'} big onClick={() => close(true)}>
                  {dialog.confirm ?? 'Confirm'}
                </Btn>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </UiContext.Provider>
  );
}

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 sm:items-center sm:p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-gold-400/30 bg-wine-900 p-5 shadow-2xl sm:rounded-3xl"
            initial={{ y: 80 }}
            animate={{ y: 0 }}
            exit={{ y: 80 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-display text-2xl text-gold-300">{title}</h3>
              <button className="h-10 w-10 rounded-full bg-white/10 text-xl" onClick={onClose} aria-label="Close">
                ✕
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
