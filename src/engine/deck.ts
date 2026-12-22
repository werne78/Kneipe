import type { Card, CardId, GameType, PlayerIndex, Rank, SeatRole, Suit } from './types';

export const SUITS: readonly Suit[] = ['eichel', 'gruen', 'herz', 'schellen'];

export const RANKS: readonly Rank[] = ['ass', '10', 'koenig', 'ober', 'unter', '9', '8', '7'];

export const SUIT_NAMES: Record<Suit, string> = {
  eichel: 'Eichel',
  gruen: 'Grün',
  herz: 'Herz',
  schellen: 'Schellen',
};

export const GAME_TYPE_NAMES: Record<GameType, string> = {
  eichel: 'Eichel',
  gruen: 'Grün',
  herz: 'Herz',
  schellen: 'Schellen',
  grand: 'Grand',
  null: 'Null',
};

export const RANK_NAMES: Record<Rank, string> = {
  ass: 'Ass',
  '10': '10',
  koenig: 'König',
  ober: 'Ober',
  unter: 'Unter',
  '9': '9',
  '8': '8',
  '7': '7',
};

export const RANK_SHORT: Record<Rank, string> = {
  ass: 'A',
  '10': '10',
  koenig: 'K',
  ober: 'O',
  unter: 'U',
  '9': '9',
  '8': '8',
  '7': '7',
};

export const CARD_POINTS: Record<Rank, number> = {
  ass: 11,
  '10': 10,
  koenig: 4,
  ober: 3,
  unter: 2,
  '9': 0,
  '8': 0,
  '7': 0,
};

export const SUIT_BASE_VALUE: Record<Suit, number> = {
  eichel: 12,
  gruen: 11,
  herz: 10,
  schellen: 9,
};

export function cardLabel(card: Card): string {
  return `${SUIT_NAMES[card.suit]} ${RANK_NAMES[card.rank]}`;
}

export function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({
        id: `${suit}-${rank}` as CardId,
        suit,
        rank,
      });
    }
  }
  return deck;
}

/** Deterministischer PRNG (Mulberry32) für reproduzierbare Spiele und Tests. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleDeck(deck: readonly Card[], seed: number): Card[] {
  const copy = [...deck];
  const rand = mulberry32(seed);
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function dealCards(seed: number): {
  hands: [Card[], Card[], Card[]];
  skat: Card[];
} {
  const shuffled = shuffleDeck(createDeck(), seed);
  return {
    hands: [shuffled.slice(0, 10), shuffled.slice(10, 20), shuffled.slice(20, 30)],
    skat: shuffled.slice(30, 32),
  };
}

export function getVorhand(dealer: PlayerIndex): PlayerIndex {
  return ((dealer + 1) % 3) as PlayerIndex;
}

export function getMittelhand(dealer: PlayerIndex): PlayerIndex {
  return ((dealer + 2) % 3) as PlayerIndex;
}

export function getHinterhand(dealer: PlayerIndex): PlayerIndex {
  return dealer;
}

export function getSeatRole(player: PlayerIndex, dealer: PlayerIndex): SeatRole {
  if (player === getVorhand(dealer)) return 'vorhand';
  if (player === getMittelhand(dealer)) return 'mittelhand';
  return 'hinterhand';
}

export const SEAT_ROLE_NAMES: Record<SeatRole, string> = {
  vorhand: 'Vorhand',
  mittelhand: 'Mittelhand',
  hinterhand: 'Hinterhand',
};

const SUIT_ORDER_DEFAULT: Record<Suit, number> = {
  eichel: 0,
  herz: 1,
  gruen: 2,
  schellen: 3,
};

const UNTER_ORDER: Record<Suit, number> = {
  eichel: 0,
  gruen: 1,
  herz: 2,
  schellen: 3,
};

const NORMAL_RANK_ORDER: Record<Rank, number> = {
  ass: 0,
  '10': 1,
  koenig: 2,
  ober: 3,
  unter: 4,
  '9': 5,
  '8': 6,
  '7': 7,
};

const NULL_RANK_ORDER: Record<Rank, number> = {
  ass: 0,
  koenig: 1,
  ober: 2,
  unter: 3,
  '10': 4,
  '9': 5,
  '8': 6,
  '7': 7,
};

export function sortHand(cards: readonly Card[], gameType: GameType | null = null): Card[] {
  return [...cards].sort((a, b) => {
    if (gameType === 'null') {
      const suitDiff = SUIT_ORDER_DEFAULT[a.suit] - SUIT_ORDER_DEFAULT[b.suit];
      if (suitDiff !== 0) return suitDiff;
      return NULL_RANK_ORDER[a.rank] - NULL_RANK_ORDER[b.rank];
    }

    const aIsUnter = a.rank === 'unter';
    const bIsUnter = b.rank === 'unter';
    if (aIsUnter && bIsUnter) {
      return UNTER_ORDER[a.suit] - UNTER_ORDER[b.suit];
    }
    if (aIsUnter) return -1;
    if (bIsUnter) return 1;

    const trumpSuit: Suit | null =
      gameType && gameType !== 'grand' ? gameType : null;
    const aIsTrumpSuit = trumpSuit !== null && a.suit === trumpSuit;
    const bIsTrumpSuit = trumpSuit !== null && b.suit === trumpSuit;

    if (aIsTrumpSuit && !bIsTrumpSuit) return -1;
    if (!aIsTrumpSuit && bIsTrumpSuit) return 1;

    const suitDiff = SUIT_ORDER_DEFAULT[a.suit] - SUIT_ORDER_DEFAULT[b.suit];
    if (suitDiff !== 0) return suitDiff;

    return NORMAL_RANK_ORDER[a.rank] - NORMAL_RANK_ORDER[b.rank];
  });
}
