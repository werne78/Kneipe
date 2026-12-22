import { getNextBid } from '../engine/bidding';
import { CARD_POINTS, mulberry32 } from '../engine/deck';
import { getCardTrickStrength, getEffectiveSuit, getLegalCards, isTrump } from '../engine/rules';
import type { Card, GameAction } from '../engine/types';
import { chooseBestDeclaration, getMaxBidForHand } from './evaluate';
import type { AIView } from './types';

export function decideBeginnerAction(view: AIView, seed: number): GameAction {
  const rand = mulberry32(seed);
  const player = view.player;

  if (view.phase === 'BIDDING') {
    const maxBid = getMaxBidForHand(view.hand, 0.78);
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
    return { type: 'PICK_UP_SKAT', player };
  }

  if (view.phase === 'DISCARDING') {
    const candidates = [...view.hand].sort((a, b) => {
      const aUnter = a.rank === 'unter' ? 100 : 0;
      const bUnter = b.rank === 'unter' ? 100 : 0;
      return aUnter - bUnter + (rand() - 0.5) * 15;
    });
    return {
      type: 'DISCARD',
      player,
      cards: [candidates[0].id, candidates[1].id],
    };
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

  const gameType = view.declaration!.gameType;
  const legal = getLegalCards(view.hand, view.currentTrick, gameType);
  if (legal.length === 1) {
    return { type: 'PLAY_CARD', player, cardId: legal[0].id };
  }

  if (rand() < 0.45) {
    const chosen = legal[Math.floor(rand() * legal.length)];
    return { type: 'PLAY_CARD', player, cardId: chosen.id };
  }

  const plays = view.currentTrick?.plays ?? [];
  if (gameType === 'null') {
    const lowest = [...legal].sort((a, b) => CARD_POINTS[a.rank] - CARD_POINTS[b.rank])[0];
    return { type: 'PLAY_CARD', player, cardId: lowest.id };
  }

  if (plays.length === 0) {
    const chosen = [...legal].sort((a, b) => CARD_POINTS[b.rank] - CARD_POINTS[a.rank])[0];
    return { type: 'PLAY_CARD', player, cardId: chosen.id };
  }

  const ledEff = getEffectiveSuit(plays[0].card, gameType);
  let bestStrength = -1;
  for (const p of plays) {
    const s = getCardTrickStrength(p.card, ledEff, gameType);
    if (s > bestStrength) bestStrength = s;
  }

  const winners: Card[] = legal.filter(
    (c) => getCardTrickStrength(c, ledEff, gameType) > bestStrength,
  );
  if (winners.length > 0) {
    const pick = winners.sort((a, b) => {
      const aT = isTrump(a, gameType) ? 1 : 0;
      const bT = isTrump(b, gameType) ? 1 : 0;
      return aT - bT || CARD_POINTS[a.rank] - CARD_POINTS[b.rank];
    })[0];
    return { type: 'PLAY_CARD', player, cardId: pick.id };
  }

  const dump = [...legal].sort((a, b) => CARD_POINTS[a.rank] - CARD_POINTS[b.rank])[0];
  return { type: 'PLAY_CARD', player, cardId: dump.id };
}
