import type {
  BiddingState,
  Card,
  Declaration,
  GameState,
  Phase,
  PlayerIndex,
  Trick,
} from '../engine/types';

export type AIDifficulty = 'beginner' | 'intermediate' | 'strong';

export const AI_DIFFICULTY_LABELS: Record<AIDifficulty, string> = {
  beginner: 'Einsteiger',
  intermediate: 'Fortgeschritten',
  strong: 'Stark',
};

export interface AIView {
  readonly player: PlayerIndex;
  readonly dealer: PlayerIndex;
  readonly phase: Phase;
  readonly hand: readonly Card[];
  readonly ownSkat: readonly Card[] | null;
  readonly handSizes: readonly [number, number, number];
  readonly bidding: BiddingState;
  readonly declarer: PlayerIndex | null;
  readonly bidValue: number;
  readonly pickedUpSkat: boolean;
  readonly declaration: Declaration | null;
  readonly currentTrick: Trick | null;
  readonly completedTricks: readonly Trick[];
  readonly ouvertHand: readonly Card[] | null;
}

export function buildAIView(state: GameState, player: PlayerIndex): AIView {
  const isDeclarer = state.declarer === player;
  const ownSkat =
    isDeclarer && state.pickedUpSkat && state.skat.length === 2 ? state.skat : null;

  const ouvertHand =
    state.declaration?.ouvert && state.declarer !== null && state.declarer !== player
      ? state.hands[state.declarer]
      : null;

  return {
    player,
    dealer: state.dealer,
    phase: state.phase,
    hand: state.hands[player],
    ownSkat,
    handSizes: [state.hands[0].length, state.hands[1].length, state.hands[2].length],
    bidding: state.bidding,
    declarer: state.declarer,
    bidValue: state.bidValue,
    pickedUpSkat: state.pickedUpSkat,
    declaration: state.declaration,
    currentTrick: state.currentTrick,
    completedTricks: state.completedTricks,
    ouvertHand,
  };
}
