import { getNextBid } from '../engine/bidding';
import { CARD_POINTS } from '../engine/deck';
import {
  determineTrickWinner,
  getCardTrickStrength,
  getEffectiveSuit,
  getLegalCards,
  isTrump,
} from '../engine/rules';
import type { Card, GameAction, GameType, PlayerIndex, Trick } from '../engine/types';
import {
  chooseBestDeclaration,
  chooseBestDiscard,
  evaluateAllGames,
  getMaxBidForHand,
} from './evaluate';
import type { AIView } from './types';

function countRemainingUnknownTrumps(
  hand: readonly Card[],
  completedTricks: readonly Trick[],
  currentTrick: Trick | null,
  ownSkat: readonly Card[] | null,
  gameType: GameType,
): number {
  if (gameType === 'null') return 0;
  const totalTrumps = gameType === 'grand' ? 4 : 11;
  let seen = 0;

  for (const c of hand) if (isTrump(c, gameType)) seen++;
  if (ownSkat) {
    for (const c of ownSkat) if (isTrump(c, gameType)) seen++;
  }
  for (const t of completedTricks) {
    for (const p of t.plays) if (isTrump(p.card, gameType)) seen++;
  }
  if (currentTrick) {
    for (const p of currentTrick.plays) if (isTrump(p.card, gameType)) seen++;
  }
  return Math.max(0, totalTrumps - seen);
}

export function chooseHeuristicCard(
  hand: readonly Card[],
  currentTrick: Trick | null,
  completedTricks: readonly Trick[],
  ownSkat: readonly Card[] | null,
  player: PlayerIndex,
  declarer: PlayerIndex,
  gameType: GameType,
): Card {
  const legal = getLegalCards(hand, currentTrick, gameType);
  if (legal.length === 1) return legal[0];

  const isDeclarer = player === declarer;
  const plays = currentTrick?.plays ?? [];

  if (gameType === 'null') {
    const nullOrder = (c: Card) => getCardTrickStrength(c, c.suit, 'null');
    if (plays.length === 0) {
      return [...legal].sort((a, b) => nullOrder(a) - nullOrder(b))[0];
    }

    const ledSuit = plays[0].card.suit;
    let highestSoFar = -1;
    for (const p of plays) {
      const s = getCardTrickStrength(p.card, ledSuit, 'null');
      if (s > highestSoFar) highestSoFar = s;
    }

    if (isDeclarer) {
      const safe = legal.filter((c) => getCardTrickStrength(c, ledSuit, 'null') < highestSoFar);
      if (safe.length > 0) {
        return safe.sort((a, b) => nullOrder(b) - nullOrder(a))[0];
      }
      const canDuckBySuit = legal.filter((c) => c.suit !== ledSuit);
      if (canDuckBySuit.length > 0) {
        return canDuckBySuit.sort((a, b) => nullOrder(b) - nullOrder(a))[0];
      }
      return [...legal].sort((a, b) => nullOrder(a) - nullOrder(b))[0];
    } else {
      const winnerSoFar = determineTrickWinner(plays, 'null');
      if (winnerSoFar === declarer) {
        const below = legal.filter((c) => getCardTrickStrength(c, ledSuit, 'null') < highestSoFar);
        if (below.length > 0) {
          return below.sort((a, b) => nullOrder(b) - nullOrder(a))[0];
        }
      }
      return [...legal].sort((a, b) => nullOrder(a) - nullOrder(b))[0];
    }
  }

  const remainingOppTrumps = countRemainingUnknownTrumps(
    hand,
    completedTricks,
    currentTrick,
    ownSkat,
    gameType,
  );

  if (plays.length === 0) {
    if (isDeclarer) {
      const trumps = legal.filter((c) => isTrump(c, gameType));
      if (trumps.length > 0 && remainingOppTrumps > 0) {
        return trumps.sort(
          (a, b) =>
            getCardTrickStrength(b, 'trump', gameType) -
            getCardTrickStrength(a, 'trump', gameType),
        )[0];
      }
      const nonTrumpAces = legal.filter((c) => !isTrump(c, gameType) && c.rank === 'ass');
      if (nonTrumpAces.length > 0) return nonTrumpAces[0];

      return [...legal].sort(
        (a, b) =>
          getCardTrickStrength(b, getEffectiveSuit(b, gameType), gameType) -
          getCardTrickStrength(a, getEffectiveSuit(a, gameType), gameType),
      )[0];
    } else {
      const nonTrumps = legal.filter((c) => !isTrump(c, gameType));
      if (nonTrumps.length > 0) {
        const aces = nonTrumps.filter((c) => c.rank === 'ass');
        if (aces.length > 0) return aces[0];

        const lowCards = nonTrumps.filter((c) => CARD_POINTS[c.rank] === 0);
        if (lowCards.length > 0) return lowCards[0];

        return nonTrumps.sort((a, b) => CARD_POINTS[a.rank] - CARD_POINTS[b.rank])[0];
      }
      return [...legal].sort(
        (a, b) =>
          getCardTrickStrength(a, 'trump', gameType) -
          getCardTrickStrength(b, 'trump', gameType),
      )[0];
    }
  }

  const ledEff = getEffectiveSuit(plays[0].card, gameType);
  const currentWinner = determineTrickWinner(plays, gameType);
  const partnerIsWinning = !isDeclarer && currentWinner !== declarer;
  const trickPointsSoFar = plays.reduce((sum, p) => sum + CARD_POINTS[p.card.rank], 0);

  let highestStrength = -1;
  for (const p of plays) {
    const s = getCardTrickStrength(p.card, ledEff, gameType);
    if (s > highestStrength) highestStrength = s;
  }

  const winningCards = legal.filter(
    (c) => getCardTrickStrength(c, ledEff, gameType) > highestStrength,
  );

  if (partnerIsWinning && (plays.length === 2 || highestStrength >= 102)) {
    const nonTrumpSchmier = legal
      .filter((c) => !isTrump(c, gameType))
      .sort((a, b) => CARD_POINTS[b.rank] - CARD_POINTS[a.rank]);
    if (nonTrumpSchmier.length > 0 && CARD_POINTS[nonTrumpSchmier[0].rank] >= 4) {
      return nonTrumpSchmier[0];
    }
    return [...legal].sort((a, b) => CARD_POINTS[b.rank] - CARD_POINTS[a.rank])[0];
  }

  if (winningCards.length > 0) {
    const shouldWin =
      isDeclarer ||
      plays.length === 2 ||
      trickPointsSoFar >= 10 ||
      currentWinner === declarer;

    if (shouldWin) {
      if (plays.length === 2) {
        return winningCards.sort((a, b) => {
          const ptsDiff = CARD_POINTS[b.rank] - CARD_POINTS[a.rank];
          if (ptsDiff !== 0) return ptsDiff;
          return (
            getCardTrickStrength(a, ledEff, gameType) -
            getCardTrickStrength(b, ledEff, gameType)
          );
        })[0];
      }
      return winningCards.sort(
        (a, b) =>
          getCardTrickStrength(a, ledEff, gameType) -
          getCardTrickStrength(b, ledEff, gameType),
      )[0];
    }
  }

  return [...legal].sort((a, b) => {
    const aTrump = isTrump(a, gameType) ? 1 : 0;
    const bTrump = isTrump(b, gameType) ? 1 : 0;
    if (aTrump !== bTrump) return aTrump - bTrump;
    return CARD_POINTS[a.rank] - CARD_POINTS[b.rank];
  })[0];
}

export function decideIntermediateAction(view: AIView): GameAction {
  const player = view.player;

  if (view.phase === 'BIDDING') {
    const maxBid = getMaxBidForHand(view.hand, 1.0);
    if (view.bidding.awaitingResponse) {
      return view.bidding.currentBid <= maxBid
        ? { type: 'HOLD', player }
        : { type: 'PASS', player };
    }
    const nextBid = getNextBid(view.bidding.currentBid);
    if (nextBid !== null && nextBid <= maxBid) {
      return { type: 'BID', player, value: nextBid };
    }
    return { type: 'PASS', player };
  }

  if (view.phase === 'SKAT_DECISION') {
    const evals = evaluateAllGames(view.hand);
    const strongHand = evals.some((e) => e.handPlayable && e.maxSafeBid >= view.bidValue);
    return strongHand ? { type: 'PLAY_HAND', player } : { type: 'PICK_UP_SKAT', player };
  }

  if (view.phase === 'DISCARDING') {
    const pair = chooseBestDiscard(view.hand, view.bidValue);
    return { type: 'DISCARD', player, cards: pair };
  }

  if (view.phase === 'DECLARATION') {
    const declaration = chooseBestDeclaration(
      view.hand,
      view.ownSkat,
      view.bidValue,
      !view.pickedUpSkat,
    );
    return { type: 'DECLARE', player, declaration };
  }

  const card = chooseHeuristicCard(
    view.hand,
    view.currentTrick,
    view.completedTricks,
    view.ownSkat,
    player,
    view.declarer!,
    view.declaration!.gameType,
  );
  return { type: 'PLAY_CARD', player, cardId: card.id };
}
