import type { AIDifficulty } from '../../ai/types';
import { CARD_POINTS, mulberry32 } from '../../engine/deck';
import type { Card } from '../../engine/types';
import {
  determineSchafkopfTrickWinner,
  getCallableSuits,
  getSchafkopfCardStrength,
  getSchafkopfEffectiveSuit,
  getSchafkopfLegalCards,
  isSchafkopfTrump,
} from './rules';
import type { FourPlayerIndex, SchafkopfAction, SchafkopfState } from './types';

export function decideSchafkopfAIAction(
  state: SchafkopfState,
  player: FourPlayerIndex,
  difficulty: AIDifficulty,
  seed: number,
): SchafkopfAction {
  const rand = mulberry32(seed);
  const hand = state.hands[player];

  if (state.phase === 'CALLING') {
    const unters = hand.filter((c) => c.rank === 'unter');
    const aces = hand.filter((c) => c.rank === 'ass');
    const trumps = hand.filter((c) => isSchafkopfTrump(c, 'sauspiel'));
    const highTrumps = hand.filter((c) => c.rank === 'ober');

    if (
      (unters.length >= 3 && aces.length >= 1) ||
      (unters.length >= 2 &&
        unters.some((c) => c.suit === 'eichel') &&
        aces.length >= 3)
    ) {
      return { type: 'MAKE_CALL', call: { player, gameType: 'wenz' } };
    }

    const callable = getCallableSuits(hand);
    const threshold = difficulty === 'beginner' ? 5 : 4;
    if (callable.length > 0 && (trumps.length >= threshold || (trumps.length >= 3 && highTrumps.length >= 2))) {
      const bestSuit = [...callable].sort((a, b) => {
        const countA = hand.filter((c) => !isSchafkopfTrump(c, 'sauspiel') && c.suit === a).length;
        const countB = hand.filter((c) => !isSchafkopfTrump(c, 'sauspiel') && c.suit === b).length;
        return countA - countB;
      })[0];
      return {
        type: 'MAKE_CALL',
        call: { player, gameType: 'sauspiel', calledSuit: bestSuit },
      };
    }

    return { type: 'PASS_CALL', player };
  }

  const call = state.call!;
  const legal = getSchafkopfLegalCards(hand, state.currentTrick, call, player, state.partner);
  if (legal.length === 1) {
    return { type: 'PLAY_CARD', player, cardId: legal[0].id };
  }

  if (difficulty === 'beginner' && rand() < 0.4) {
    const pick = legal[Math.floor(rand() * legal.length)];
    return { type: 'PLAY_CARD', player, cardId: pick.id };
  }

  const plays = state.currentTrick?.plays ?? [];
  const gameType = call.gameType;
  const isDeclarerTeam =
    player === call.player || (call.gameType === 'sauspiel' && player === state.partner);

  if (plays.length === 0) {
    if (
      !isDeclarerTeam &&
      call.gameType === 'sauspiel' &&
      call.calledSuit &&
      !state.partnerRevealed
    ) {
      const searchCards = legal.filter(
        (c) => !isSchafkopfTrump(c, 'sauspiel') && c.suit === call.calledSuit,
      );
      if (searchCards.length > 0) {
        return { type: 'PLAY_CARD', player, cardId: searchCards[0].id };
      }
    }

    const nonTrumpAces = legal.filter((c) => !isSchafkopfTrump(c, gameType) && c.rank === 'ass');
    if (nonTrumpAces.length > 0) {
      return { type: 'PLAY_CARD', player, cardId: nonTrumpAces[0].id };
    }

    if (isDeclarerTeam) {
      const trumps = legal.filter((c) => isSchafkopfTrump(c, gameType));
      if (trumps.length > 0) {
        const high = trumps.sort(
          (a, b) =>
            getSchafkopfCardStrength(b, 'trump', gameType) -
            getSchafkopfCardStrength(a, 'trump', gameType),
        )[0];
        return { type: 'PLAY_CARD', player, cardId: high.id };
      }
    }

    const low = [...legal].sort((a, b) => CARD_POINTS[a.rank] - CARD_POINTS[b.rank])[0];
    return { type: 'PLAY_CARD', player, cardId: low.id };
  }

  const ledEff = getSchafkopfEffectiveSuit(plays[0].card, gameType);
  const currentWinner = determineSchafkopfTrickWinner(plays, gameType);
  const winnerIsPartner =
    state.partnerRevealed &&
    ((isDeclarerTeam &&
      (currentWinner === call.player || currentWinner === state.partner)) ||
      (!isDeclarerTeam &&
        currentWinner !== call.player &&
        currentWinner !== state.partner));

  let maxStr = -1;
  for (const p of plays) {
    const s = getSchafkopfCardStrength(p.card, ledEff, gameType);
    if (s > maxStr) maxStr = s;
  }

  if (winnerIsPartner && (plays.length === 3 || maxStr >= 203)) {
    const schmier = [...legal].sort((a, b) => CARD_POINTS[b.rank] - CARD_POINTS[a.rank])[0];
    return { type: 'PLAY_CARD', player, cardId: schmier.id };
  }

  const winners: Card[] = legal.filter(
    (c) => getSchafkopfCardStrength(c, ledEff, gameType) > maxStr,
  );
  if (winners.length > 0) {
    const cheapestWin = winners.sort(
      (a, b) =>
        getSchafkopfCardStrength(a, ledEff, gameType) -
        getSchafkopfCardStrength(b, ledEff, gameType),
    )[0];
    return { type: 'PLAY_CARD', player, cardId: cheapestWin.id };
  }

  const dump = [...legal].sort((a, b) => {
    const aT = isSchafkopfTrump(a, gameType) ? 1 : 0;
    const bT = isSchafkopfTrump(b, gameType) ? 1 : 0;
    if (aT !== bT) return aT - bT;
    return CARD_POINTS[a.rank] - CARD_POINTS[b.rank];
  })[0];

  return { type: 'PLAY_CARD', player, cardId: dump.id };
}
