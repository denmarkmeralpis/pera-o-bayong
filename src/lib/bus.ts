type Handler<T> = (payload: T) => void;

/** Tiny event bus for one-shot visual effects on the display. */
export function createBus<T>() {
  const handlers = new Set<Handler<T>>();
  return {
    emit(payload: T) {
      handlers.forEach((h) => h(payload));
    },
    on(handler: Handler<T>) {
      handlers.add(handler);
      return () => {
        handlers.delete(handler);
      };
    },
  };
}

export type LocalFx =
  | { type: 'confetti'; power?: number }
  | { type: 'fireworks'; seconds?: number }
  | { type: 'coins'; count?: number }
  | { type: 'flash'; color?: string }
  | { type: 'shake' }
  | { type: 'lights'; ms?: number }
  | { type: 'spotlight' }
  | { type: 'emoji'; emojis: string[]; count?: number };

export const fxBus = createBus<LocalFx>();
