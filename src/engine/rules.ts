import { CARD_POINTS } from './deck';
import type { Card, GameType, PlayerIndex, Rank, Suit, Trick, TrickPlay } from './types';

export type EffectiveSuit = Suit | 'trump';

const UNTER_STRENGTH: Record<Suit, number> = {
  eichel: 104,
  gruen: 103,
  herz: 102,
  schellen: 101,
};

const NORMAL_RANK_STRENGTH: Record<Rank, number> = {
  ass: 7,
  '10': 6,
  koenig: 5,
  ober: 4,
  unter: 3,
  '9': 2,
  '8': 1,
  '7': 0,
};

const NULL_RANK_STRENGTH: Record<Rank, number> = {
  ass: 7,
  koenig: 6,
  ober: 5,
  unter: 4,
  '10': 3,
  '9': 2,
  '8': 1,
  '7': 0,
};

export function isTrump(card: Card, gameType: GameType): boolean {
  if (gameType === 'null') return false;
  if (card.rank === 'unter') return true;
  if (gameType === 'grand') return false;
  return card.suit === gameType;
}

export function getEffectiveSuit(card: Card, gameType: GameType): EffectiveSuit {
  return isTrump(card, gameType) ? 'trump' : card.suit;
}

export function getLegalCards(
  hand: readonly Card[],
  currentTrick: Trick | null,
  gameType: GameType,
): Card[] {
  if (!currentTrick || currentTrick.plays.length === 0) {
    return [...hand];
  }

  const ledCard = currentTrick.plays[0].card;
  const ledEffectiveSuit = getEffectiveSuit(ledCard, gameType);
  const matching = hand.filter((c) => getEffectiveSuit(c, gameType) === ledEffectiveSuit);

  return matching.length > 0 ? matching : [...hand];
}

export function isCardLegal(
  card: Card,
  hand: readonly Card[],
  currentTrick: Trick | null,
  gameType: GameType,
): boolean {
  return getLegalCards(hand, currentTrick, gameType).some((c) => c.id === card.id);
}

export function getCardTrickStrength(
  card: Card,
  ledEffectiveSuit: EffectiveSuit,
  gameType: GameType,
): number {
  if (gameType === 'null') {
    if (card.suit !== ledEffectiveSuit) return -1;
    return NULL_RANK_STRENGTH[card.rank];
  }

  if (isTrump(card, gameType)) {
    if (card.rank === 'unter') {
      return UNTER_STRENGTH[card.suit];
    }
    return 50 + NORMAL_RANK_STRENGTH[card.rank];
  }

  if (card.suit === ledEffectiveSuit) {
    return NORMAL_RANK_STRENGTH[card.rank];
  }

  return -1;
}

export function determineTrickWinner(
  plays: readonly TrickPlay[],
  gameType: GameType,
): PlayerIndex {
  if (plays.length === 0) {
    throw new Error('Cannot determine winner of empty trick');
  }
  const ledEffectiveSuit = getEffectiveSuit(plays[0].card, gameType);
  let best = plays[0];
  let bestStrength = getCardTrickStrength(best.card, ledEffectiveSuit, gameType);

  for (let i = 1; i < plays.length; i++) {
    const candidate = plays[i];
    const strength = getCardTrickStrength(candidate.card, ledEffectiveSuit, gameType);
    if (strength > bestStrength) {
      best = candidate;
      bestStrength = strength;
    }
  }

  return best.player;
}

export function calculateTrickPoints(plays: readonly TrickPlay[]): number {
  return plays.reduce((sum, play) => sum + CARD_POINTS[play.card.rank], 0);
}
