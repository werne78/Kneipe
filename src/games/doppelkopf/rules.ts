import { CARD_POINTS, SUITS, SUIT_NAMES, RANK_NAMES, mulberry32 } from '../../engine/deck';
import type { Rank, Suit } from '../../engine/types';
import type { FourPlayerIndex } from '../schafkopf/types';
import type { DokoCard, DokoTrick, DokoTrickPlay } from './types';

export type DokoEffectiveSuit = Suit | 'trump';

const DOKO_RANKS: readonly Rank[] = ['ass', '10', 'koenig', 'ober', 'unter', '9'];

const SUIT_ORDER: Record<Suit, number> = {
  eichel: 4,
  gruen: 3,
  herz: 2,
  schellen: 1,
};

const RANK_STRENGTH: Record<Rank, number> = {
  ass: 6,
  '10': 5,
  koenig: 4,
  ober: 3,
  unter: 2,
  '9': 1,
  '8': 0,
  '7': 0,
};

export function createDokoDeck(): DokoCard[] {
  const deck: DokoCard[] = [];
  for (const copy of [1, 2] as const) {
    for (const suit of SUITS) {
      for (const rank of DOKO_RANKS) {
        deck.push({
          id: `${suit}-${rank}-${copy}`,
          suit,
          rank,
          copy,
        });
      }
    }
  }
  return deck;
}

export function shuffleDokoDeck(seed: number): DokoCard[] {
  const copy = createDokoDeck();
  const rand = mulberry32(seed);
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function isDokoTrump(card: DokoCard): boolean {
  if (card.suit === 'herz' && card.rank === '10') return true;
  if (card.rank === 'ober' || card.rank === 'unter') return true;
  if (card.suit === 'schellen') return true;
  return false;
}

export function getDokoEffectiveSuit(card: DokoCard): DokoEffectiveSuit {
  return isDokoTrump(card) ? 'trump' : card.suit;
}

export function getDokoCardStrength(
  card: DokoCard,
  ledEffective: DokoEffectiveSuit,
): number {
  if (isDokoTrump(card)) {
    if (card.suit === 'herz' && card.rank === '10') return 300;
    if (card.rank === 'ober') return 200 + SUIT_ORDER[card.suit];
    if (card.rank === 'unter') return 100 + SUIT_ORDER[card.suit];
    return 50 + RANK_STRENGTH[card.rank];
  }
  if (card.suit === ledEffective) {
    return RANK_STRENGTH[card.rank];
  }
  return -1;
}

export function getDokoLegalCards(
  hand: readonly DokoCard[],
  currentTrick: DokoTrick | null,
): DokoCard[] {
  if (!currentTrick || currentTrick.plays.length === 0) {
    return [...hand];
  }
  const ledEff = getDokoEffectiveSuit(currentTrick.plays[0].card);
  const matching = hand.filter((c) => getDokoEffectiveSuit(c) === ledEff);
  return matching.length > 0 ? matching : [...hand];
}

export function determineDokoTrickWinner(plays: readonly DokoTrickPlay[]): FourPlayerIndex {
  const ledEff = getDokoEffectiveSuit(plays[0].card);
  let best = plays[0];
  let bestStr = getDokoCardStrength(best.card, ledEff);

  for (let i = 1; i < plays.length; i++) {
    const str = getDokoCardStrength(plays[i].card, ledEff);
    if (str > bestStr) {
      best = plays[i];
      bestStr = str;
    }
  }
  return best.player;
}

export function calculateDokoTrickPoints(plays: readonly DokoTrickPlay[]): number {
  return plays.reduce((sum, p) => sum + CARD_POINTS[p.card.rank], 0);
}

export function sortDokoHand(cards: readonly DokoCard[]): DokoCard[] {
  const suitOrder: Record<Suit, number> = {
    eichel: 0,
    gruen: 1,
    herz: 2,
    schellen: 3,
  };
  return [...cards].sort((a, b) => {
    const aT = isDokoTrump(a);
    const bT = isDokoTrump(b);
    if (aT && bT) {
      return getDokoCardStrength(b, 'trump') - getDokoCardStrength(a, 'trump');
    }
    if (aT) return -1;
    if (bT) return 1;
    const sDiff = suitOrder[a.suit] - suitOrder[b.suit];
    if (sDiff !== 0) return sDiff;
    return RANK_STRENGTH[b.rank] - RANK_STRENGTH[a.rank];
  });
}

export function explainDokoIllegalMove(
  card: DokoCard,
  hand: readonly DokoCard[],
  currentTrick: DokoTrick | null,
): { title: string; summary: string; detail: string } | null {
  if (!currentTrick || currentTrick.plays.length === 0) return null;
  const legal = getDokoLegalCards(hand, currentTrick);
  if (legal.some((c) => c.id === card.id)) return null;

  const led = currentTrick.plays[0].card;
  const ledEff = getDokoEffectiveSuit(led);
  const label = (c: DokoCard) => `${SUIT_NAMES[c.suit]} ${RANK_NAMES[c.rank]}`;
  const examples = legal.slice(0, 4).map(label).join(', ');

  if (ledEff === 'trump') {
    return {
      title: 'Trumpf muss bedient werden',
      summary: `Es wurde Trumpf angespielt (${label(led)}).`,
      detail: `Im Doppelkopf sind Herz 10 (Dullen), alle Damen/Ober, alle Buben/Unter und alle Karo/Schellen Trumpf. Du hast noch Trumpf: ${examples}.`,
    };
  }

  return {
    title: `${SUIT_NAMES[ledEff]} muss bedient werden`,
    summary: `Es wurde ${SUIT_NAMES[ledEff]} angespielt (${label(led)}).`,
    detail: `Nach der Bedienpflicht musst du ${SUIT_NAMES[ledEff]} zugeben (Herz 10, Damen und Buben zählen als Trumpf, nicht als Fehlfarbe). Spielbar: ${examples}.`,
  };
}
