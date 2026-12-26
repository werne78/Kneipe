import type { Card, Suit } from '../../engine/types';

export type FourPlayerIndex = 0 | 1 | 2 | 3;

export type SchafkopfGameType =
  | 'sauspiel'
  | 'wenz'
  | 'solo-eichel'
  | 'solo-gruen'
  | 'solo-herz'
  | 'solo-schellen';

export interface SchafkopfCall {
  readonly player: FourPlayerIndex;
  readonly gameType: SchafkopfGameType;
  readonly calledSuit?: Exclude<Suit, 'herz'>;
}

export interface SchafkopfTrickPlay {
  readonly player: FourPlayerIndex;
  readonly card: Card;
}

export interface SchafkopfTrick {
  readonly index: number;
  readonly leader: FourPlayerIndex;
  readonly plays: readonly SchafkopfTrickPlay[];
  readonly winner?: FourPlayerIndex;
  readonly points?: number;
}

export type SchafkopfPhase = 'CALLING' | 'TRICK_PLAY' | 'PASSED_OUT' | 'SCORING';

export interface SchafkopfResult {
  readonly call: SchafkopfCall;
  readonly declarerTeam: readonly FourPlayerIndex[];
  readonly declarerPoints: number;
  readonly opponentPoints: number;
  readonly declarerWon: boolean;
  readonly schneider: boolean;
  readonly schwarz: boolean;
  readonly laufende: number;
  readonly tariffPerPlayer: number;
  readonly deltas: readonly [number, number, number, number];
}

export interface SchafkopfState {
  readonly seed: number;
  readonly dealer: FourPlayerIndex;
  readonly phase: SchafkopfPhase;
  readonly hands: readonly [readonly Card[], readonly Card[], readonly Card[], readonly Card[]];
  readonly callingOrder: readonly FourPlayerIndex[];
  readonly callingIndex: number;
  readonly call: SchafkopfCall | null;
  readonly partner: FourPlayerIndex | null;
  readonly partnerRevealed: boolean;
  readonly currentTrick: SchafkopfTrick | null;
  readonly completedTricks: readonly SchafkopfTrick[];
  readonly result: SchafkopfResult | null;
}

export type SchafkopfAction =
  | { readonly type: 'PASS_CALL'; readonly player: FourPlayerIndex }
  | { readonly type: 'MAKE_CALL'; readonly call: SchafkopfCall }
  | { readonly type: 'PLAY_CARD'; readonly player: FourPlayerIndex; readonly cardId: string };
