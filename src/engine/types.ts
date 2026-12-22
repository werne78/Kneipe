export type Suit = 'eichel' | 'gruen' | 'herz' | 'schellen';

export type Rank = 'ass' | '10' | 'koenig' | 'ober' | 'unter' | '9' | '8' | '7';

export type CardId = `${Suit}-${Rank}`;

export interface Card {
  readonly id: CardId;
  readonly suit: Suit;
  readonly rank: Rank;
}

export type PlayerIndex = 0 | 1 | 2;

export type SeatRole = 'vorhand' | 'mittelhand' | 'hinterhand';

export type GameType = Suit | 'grand' | 'null';

export interface Declaration {
  readonly gameType: GameType;
  readonly hand: boolean;
  readonly schneiderAnnounced: boolean;
  readonly schwarzAnnounced: boolean;
  readonly ouvert: boolean;
}

export type Phase =
  | 'BIDDING'
  | 'SKAT_DECISION'
  | 'DISCARDING'
  | 'DECLARATION'
  | 'TRICK_PLAY'
  | 'PASSED_OUT'
  | 'SCORING';

export type BiddingStep = 'MH_VS_VH' | 'HH_VS_WINNER' | 'VH_FINAL';

export interface BidHistoryEntry {
  readonly player: PlayerIndex;
  readonly type: 'bid' | 'hold' | 'pass';
  readonly value?: number;
}

export interface BiddingState {
  readonly step: BiddingStep;
  readonly teller: PlayerIndex;
  readonly listener: PlayerIndex;
  readonly currentBid: number;
  readonly highestBidder: PlayerIndex | null;
  readonly awaitingResponse: boolean;
  readonly passed: readonly PlayerIndex[];
  readonly history: readonly BidHistoryEntry[];
}

export interface TrickPlay {
  readonly player: PlayerIndex;
  readonly card: Card;
}

export interface Trick {
  readonly index: number;
  readonly leader: PlayerIndex;
  readonly plays: readonly TrickPlay[];
  readonly winner?: PlayerIndex;
  readonly points?: number;
}

export interface SpitzenResult {
  readonly type: 'mit' | 'ohne';
  readonly count: number;
  readonly matadors: readonly string[];
}

export interface GameResult {
  readonly declarer: PlayerIndex;
  readonly declaration: Declaration;
  readonly bidValue: number;
  readonly won: boolean;
  readonly overbid: boolean;
  readonly declarerPoints: number;
  readonly opponentPoints: number;
  readonly declarerTricks: number;
  readonly baseValue: number;
  readonly spitzen: SpitzenResult | null;
  readonly multiplier: number;
  readonly rawGameValue: number;
  readonly finalScore: number;
  readonly schneiderAchieved: boolean;
  readonly schwarzAchieved: boolean;
  readonly endReason: 'normal' | 'claimed' | 'conceded';
}

export interface GameState {
  readonly seed: number;
  readonly dealer: PlayerIndex;
  readonly phase: Phase;
  readonly hands: readonly [readonly Card[], readonly Card[], readonly Card[]];
  readonly originalSkat: readonly Card[];
  readonly skat: readonly Card[];
  readonly bidding: BiddingState;
  readonly declarer: PlayerIndex | null;
  readonly bidValue: number;
  readonly pickedUpSkat: boolean;
  readonly declaration: Declaration | null;
  readonly currentTrick: Trick | null;
  readonly completedTricks: readonly Trick[];
  readonly result: GameResult | null;
}

export type GameAction =
  | { readonly type: 'BID'; readonly player: PlayerIndex; readonly value: number }
  | { readonly type: 'HOLD'; readonly player: PlayerIndex }
  | { readonly type: 'PASS'; readonly player: PlayerIndex }
  | { readonly type: 'PICK_UP_SKAT'; readonly player: PlayerIndex }
  | { readonly type: 'PLAY_HAND'; readonly player: PlayerIndex }
  | { readonly type: 'DISCARD'; readonly player: PlayerIndex; readonly cards: readonly [CardId, CardId] }
  | { readonly type: 'DECLARE'; readonly player: PlayerIndex; readonly declaration: Declaration }
  | { readonly type: 'PLAY_CARD'; readonly player: PlayerIndex; readonly cardId: CardId }
  | { readonly type: 'CLAIM_REST'; readonly player: PlayerIndex }
  | { readonly type: 'CONCEDE'; readonly player: PlayerIndex };
