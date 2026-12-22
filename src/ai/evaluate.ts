import { CARD_POINTS, SUITS, SUIT_BASE_VALUE } from '../engine/deck';
import { isTrump } from '../engine/rules';
import { calculateSpitzen, getBaseValue } from '../engine/scoring';
import type { Card, CardId, Declaration, GameType, Suit } from '../engine/types';

export interface GameEvaluation {
  readonly gameType: GameType;
  readonly score: number;
  readonly maxSafeBid: number;
  readonly handPlayable: boolean;
}

const NULL_RANK_RISK: Record<string, number> = {
  '7': 0,
  '8': 0.2,
  '9': 0.5,
  '10': 1.2,
  unter: 2.0,
  ober: 2.8,
  koenig: 3.5,
  ass: 4.5,
};

export function evaluateSuitGame(cards: readonly Card[], suit: Suit): GameEvaluation {
  const trumps = cards.filter((c) => isTrump(c, suit));
  const unters = cards.filter((c) => c.rank === 'unter');
  const nonTrumps = cards.filter((c) => !isTrump(c, suit));

  let score = trumps.length * 14 + unters.length * 12;

  if (unters.some((c) => c.suit === 'eichel')) score += 14;
  if (unters.some((c) => c.suit === 'gruen')) score += 10;
  if (unters.some((c) => c.suit === 'herz')) score += 6;

  if (trumps.some((c) => c.rank === 'ass')) score += 9;
  if (trumps.some((c) => c.rank === '10')) score += 6;

  for (const s of SUITS) {
    if (s === suit) continue;
    const suitCards = nonTrumps.filter((c) => c.suit === s);
    if (suitCards.length === 0) {
      score += 10;
    } else if (suitCards.length === 1 && suitCards[0].rank !== '10') {
      score += 5;
    }
    if (suitCards.some((c) => c.rank === 'ass')) {
      score += 11;
    } else if (suitCards.some((c) => c.rank === '10') && suitCards.length >= 2) {
      score += 4;
    } else if (suitCards.some((c) => c.rank === '10') && suitCards.length === 1) {
      score -= 6;
    }
  }

  const spitzen = calculateSpitzen(cards, suit)!;
  const baseValue = SUIT_BASE_VALUE[suit];
  const minVal = (spitzen.count + 1) * baseValue;

  const playable = trumps.length >= 5 && score >= 95;
  const maxSafeBid = playable ? minVal : 0;
  const handPlayable = trumps.length >= 6 && score >= 122;

  return { gameType: suit, score, maxSafeBid, handPlayable };
}

export function evaluateGrand(cards: readonly Card[]): GameEvaluation {
  const unters = cards.filter((c) => c.rank === 'unter');
  const aces = cards.filter((c) => c.rank === 'ass');
  const tens = cards.filter((c) => c.rank === '10');

  let score = unters.length * 26 + aces.length * 16 + tens.length * 7;
  if (unters.some((c) => c.suit === 'eichel')) score += 16;
  if (unters.some((c) => c.suit === 'gruen')) score += 12;

  for (const s of SUITS) {
    const sc = cards.filter((c) => c.suit === s && c.rank !== 'unter');
    if (sc.some((c) => c.rank === 'ass') && sc.some((c) => c.rank === '10')) {
      score += 10;
    }
  }

  const spitzen = calculateSpitzen(cards, 'grand')!;
  const minVal = (spitzen.count + 1) * 24;

  const playable = unters.length >= 2 && score >= 112;
  const maxSafeBid = playable ? minVal : 0;
  const handPlayable = unters.length >= 3 && score >= 138;

  return { gameType: 'grand', score, maxSafeBid, handPlayable };
}

export function evaluateNull(cards: readonly Card[]): GameEvaluation {
  let risk = 0;
  for (const s of SUITS) {
    const suitCards = cards
      .filter((c) => c.suit === s)
      .sort((a, b) => NULL_RANK_RISK[a.rank] - NULL_RANK_RISK[b.rank]);
    if (suitCards.length === 0) continue;

    const has7 = suitCards.some((c) => c.rank === '7');
    const has8 = suitCards.some((c) => c.rank === '8');
    const has9 = suitCards.some((c) => c.rank === '9');

    if (!has7) {
      if (suitCards[0].rank === '8' && suitCards.length === 1) {
        risk += 1.5;
      } else if (suitCards[0].rank === '8' && has9) {
        risk += 1.2;
      } else {
        risk += 4.5 + suitCards.length * 1.2;
      }
    } else {
      let safeSlots = 1;
      if (has8) safeSlots += 1;
      if (has9) safeSlots += 1;
      const excess = Math.max(0, suitCards.length - safeSlots);
      risk += excess * 2.2;
      if (suitCards.some((c) => c.rank === 'ass') && !has8) {
        risk += 2.0;
      }
    }
  }

  const score = Math.max(0, 140 - risk * 18);
  const playable = risk <= 2.4;
  const handPlayable = risk <= 0.8;

  return {
    gameType: 'null',
    score,
    maxSafeBid: playable ? 23 : 0,
    handPlayable,
  };
}

export function evaluateAllGames(cards: readonly Card[]): GameEvaluation[] {
  return [
    ...SUITS.map((s) => evaluateSuitGame(cards, s)),
    evaluateGrand(cards),
    evaluateNull(cards),
  ];
}

export function getMaxBidForHand(cards: readonly Card[], riskFactor = 1.0): number {
  const evals = evaluateAllGames(cards);
  let best = 0;
  for (const e of evals) {
    const bid = Math.floor(e.maxSafeBid * riskFactor);
    if (bid > best) best = bid;
  }
  return best;
}

export function chooseBestDeclaration(
  cards10: readonly Card[],
  ownSkat: readonly Card[] | null,
  bidValue: number,
  hand: boolean,
): Declaration {
  const allKnown = ownSkat ? [...cards10, ...ownSkat] : [...cards10];
  const evals = evaluateAllGames(cards10);

  let bestDecl: Declaration | null = null;
  let bestRank = -Infinity;

  for (const ev of evals) {
    const decl: Declaration = {
      gameType: ev.gameType,
      hand,
      schneiderAnnounced: false,
      schwarzAnnounced: false,
      ouvert: false,
    };

    let minVal: number;
    if (ev.gameType === 'null') {
      minVal = getBaseValue(decl);
    } else {
      const spitzen = calculateSpitzen(allKnown, ev.gameType)!;
      minVal = (spitzen.count + 1 + (hand ? 1 : 0)) * getBaseValue(decl);
    }

    const coversBid = minVal >= bidValue;
    const rank = ev.score + (coversBid ? 200 : -200);
    if (rank > bestRank) {
      bestRank = rank;
      bestDecl = decl;
    }
  }

  return (
    bestDecl ?? {
      gameType: 'eichel',
      hand,
      schneiderAnnounced: false,
      schwarzAnnounced: false,
      ouvert: false,
    }
  );
}

export function chooseBestDiscard(
  cards12: readonly Card[],
  bidValue: number,
): [CardId, CardId] {
  let bestPair: [CardId, CardId] = [cards12[0].id, cards12[1].id];
  let bestScore = -Infinity;

  for (let i = 0; i < cards12.length; i++) {
    for (let j = i + 1; j < cards12.length; j++) {
      const d1 = cards12[i];
      const d2 = cards12[j];
      const remaining = cards12.filter((_, idx) => idx !== i && idx !== j);
      const discardedPoints = CARD_POINTS[d1.rank] + CARD_POINTS[d2.rank];

      const evals = evaluateAllGames(remaining);
      for (const ev of evals) {
        if (ev.gameType !== 'null' && (d1.rank === 'unter' || d2.rank === 'unter')) {
          continue;
        }
        const spitzen =
          ev.gameType === 'null' ? null : calculateSpitzen(cards12, ev.gameType);
        const minVal =
          ev.gameType === 'null'
            ? 23
            : (spitzen!.count + 1) * getBaseValue({
                gameType: ev.gameType,
                hand: false,
                schneiderAnnounced: false,
                schwarzAnnounced: false,
                ouvert: false,
              });

        const coversBid = minVal >= bidValue ? 150 : -150;
        const pointsBonus = ev.gameType === 'null' ? 0 : discardedPoints * 1.4;
        const total = ev.score + pointsBonus + coversBid;

        if (total > bestScore) {
          bestScore = total;
          bestPair = [d1.id, d2.id];
        }
      }
    }
  }

  return bestPair;
}
