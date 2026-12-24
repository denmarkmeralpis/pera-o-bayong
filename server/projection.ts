import type {
  HostState,
  NetworkInfo,
  PersistedState,
  Prize,
  PublicPrize,
  PublicState,
} from '../shared/types';

function publicPrize(p: Prize): PublicPrize {
  return { name: p.name, value: p.value, category: p.category, image: p.image, message: p.message };
}

/**
 * The audience-safe view of the game. Prize details for a bayong are only
 * included once that bayong has actually been opened on screen.
 */
export function toPublic(state: PersistedState, hostConnected: boolean): PublicState {
  const g = state.game;
  const r = g.round;
  return {
    serverTime: Date.now(),
    phase: g.phase,
    eventTitle: state.settings.eventTitle,
    familyName: state.settings.familyName,
    sound: state.settings.sound,
    countdown: g.countdown,
    hostConnected,
    round: r
      ? {
          id: r.id,
          number: r.number,
          contestant: r.contestant,
          slots: r.slots.map((slot, i) => ({
            number: i + 1,
            revealed: slot.revealed,
            revealOrder: slot.revealed ? slot.revealOrder : null,
            prize: slot.revealed ? publicPrize(slot.prize) : null,
          })),
          tentative: r.tentative,
          selected: r.selected,
          locked: r.locked,
          offer: r.offer,
          offerPrev: r.offerPrev,
          offerSeq: r.offerSeq,
          finalOffer: r.finalOffer,
          pendingDecision: r.pendingDecision,
          decision: r.decision,
          reveal: r.reveal
            ? {
                index: r.reveal.index,
                kind: r.reveal.kind,
                stage: r.reveal.stage,
                seq: r.reveal.seq,
                prize: r.reveal.stage === 'open' ? publicPrize(r.slots[r.reveal.index].prize) : null,
                reaction: r.reveal.stage === 'open' ? r.reveal.reaction : null,
              }
            : null,
          chosenRevealed: r.chosenRevealed,
          revealAllAt: r.revealAllAt,
          outcome: r.chosenRevealed ? r.outcome : null,
        }
      : null,
  };
}

export function toHost(
  state: PersistedState,
  extra: Pick<HostState, 'undo' | 'connections' | 'network'>,
): HostState {
  return {
    serverTime: Date.now(),
    settings: state.settings,
    prizes: state.prizes,
    game: state.game,
    ...extra,
  };
}

export type { NetworkInfo };
