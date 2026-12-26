import type { Card, CardId, GameState } from '../engine/types';
import type { DokoCard, DokoState } from '../games/doppelkopf/types';
import type { SchafkopfState } from '../games/schafkopf/types';
import type { GameModeId } from '../ui/components/RulesWizardModal';

function hiddenCards(count: number, prefix: string): Card[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `hidden-${prefix}-${i}` as CardId,
    suit: 'eichel',
    rank: '7',
  }));
}

function hiddenDokoCards(count: number, prefix: string): DokoCard[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `hidden-${prefix}-${i}`,
    suit: 'eichel',
    rank: '9',
    copy: 1,
  }));
}

export function filterSkatStateForSeat(state: GameState, seat: number): GameState {
  const isScoring = state.phase === 'SCORING' || state.phase === 'PASSED_OUT';
  const showOuvertFor =
    state.declaration?.ouvert && state.declarer !== null ? state.declarer : null;

  const hands = state.hands.map((hand, idx) => {
    if (idx === seat || isScoring || idx === showOuvertFor) return hand;
    return hiddenCards(hand.length, `s${idx}`);
  }) as unknown as readonly [readonly Card[], readonly Card[], readonly Card[]];

  const canSeeSkat =
    isScoring || (state.declarer === seat && state.pickedUpSkat);

  return {
    ...state,
    hands,
    originalSkat: isScoring ? state.originalSkat : hiddenCards(state.originalSkat.length, 'oskat'),
    skat: canSeeSkat ? state.skat : hiddenCards(state.skat.length, 'skat'),
  };
}

export function filterSchafkopfStateForSeat(
  state: SchafkopfState,
  seat: number,
): SchafkopfState {
  const isScoring = state.phase === 'SCORING' || state.phase === 'PASSED_OUT';
  const hands = state.hands.map((hand, idx) => {
    if (idx === seat || isScoring) return hand;
    return hiddenCards(hand.length, `sk${idx}`);
  }) as unknown as readonly [
    readonly Card[],
    readonly Card[],
    readonly Card[],
    readonly Card[],
  ];

  const visiblePartner =
    state.partnerRevealed || state.partner === seat ? state.partner : null;

  return {
    ...state,
    hands,
    partner: visiblePartner,
  };
}

export function filterDokoStateForSeat(state: DokoState, seat: number): DokoState {
  const isScoring = state.phase === 'SCORING';
  const hands = state.hands.map((hand, idx) => {
    if (idx === seat || isScoring) return hand;
    return hiddenDokoCards(hand.length, `dk${idx}`);
  }) as unknown as readonly [
    readonly DokoCard[],
    readonly DokoCard[],
    readonly DokoCard[],
    readonly DokoCard[],
  ];

  const ownTeam = state.rePlayers.includes(seat as 0 | 1 | 2 | 3) ? 're' : 'kontra';
  const revealedTeams = state.revealedTeams.map((t, idx) =>
    idx === seat ? ownTeam : t,
  ) as unknown as DokoState['revealedTeams'];

  return {
    ...state,
    hands,
    rePlayers: isScoring
      ? state.rePlayers
      : state.rePlayers.filter((p) => p === seat || state.revealedTeams[p] === 're'),
    revealedTeams,
  };
}

export function filterStateForSeat(
  game: GameModeId,
  state: unknown,
  seat: number,
): unknown {
  switch (game) {
    case 'skat':
      return filterSkatStateForSeat(state as GameState, seat);
    case 'schafkopf':
      return filterSchafkopfStateForSeat(state as SchafkopfState, seat);
    case 'doppelkopf':
      return filterDokoStateForSeat(state as DokoState, seat);
  }
}
