import type { Card, Suit } from '../../engine/types';
import type { FourPlayerIndex } from '../schafkopf/types';

export interface DokoCard extends Omit<Card, 'id'> {
  readonly id: string;
  readonly copy: 1 | 2;
}

export type DokoTeam = 're' | 'kontra';

export interface DokoTrickPlay {
  readonly player: FourPlayerIndex;
  readonly card: DokoCard;
}

export interface DokoTrick {
  readonly index: number;
  readonly leader: FourPlayerIndex;
  readonly plays: readonly DokoTrickPlay[];
  readonly winner?: FourPlayerIndex;
  readonly points?: number;
}

export interface DokoSpecialPoint {
  readonly team: DokoTeam;
  readonly label: string;
  readonly points: number;
}

export interface DokoResult {
  readonly rePlayers: readonly FourPlayerIndex[];
  readonly kontraPlayers: readonly FourPlayerIndex[];
  readonly isSilentSolo: boolean;
  readonly rePoints: number;
  readonly kontraPoints: number;
  readonly winnerTeam: DokoTeam;
  readonly reAnnounced: boolean;
  readonly kontraAnnounced: boolean;
  readonly specialPoints: readonly DokoSpecialPoint[];
  readonly breakdown: readonly { label: string; value: string }[];
  readonly gameValue: number;
  readonly deltas: readonly [number, number, number, number];
}

export type DokoPhase = 'TRICK_PLAY' | 'SCORING';

export interface DokoState {
  readonly seed: number;
  readonly dealer: FourPlayerIndex;
  readonly phase: DokoPhase;
  readonly hands: readonly [
    readonly DokoCard[],
    readonly DokoCard[],
    readonly DokoCard[],
    readonly DokoCard[],
  ];
  readonly rePlayers: readonly FourPlayerIndex[];
  readonly revealedTeams: readonly [DokoTeam | null, DokoTeam | null, DokoTeam | null, DokoTeam | null];
  readonly reAnnounced: boolean;
  readonly kontraAnnounced: boolean;
  readonly currentTrick: DokoTrick | null;
  readonly completedTricks: readonly DokoTrick[];
  readonly result: DokoResult | null;
}

export type DokoAction =
  | { readonly type: 'PLAY_CARD'; readonly player: FourPlayerIndex; readonly cardId: string }
  | { readonly type: 'ANNOUNCE'; readonly player: FourPlayerIndex; readonly team: DokoTeam };

export type DokoSuit = Suit;
