import { CARD_POINTS } from '../../engine/deck';
import { calculateTrickPoints, determineTrickWinner, getLegalCards } from '../../engine/rules';
import type { Card, GameAction, GameType, PlayerIndex, Trick } from '../../engine/types';
import { chooseHeuristicCard, decideIntermediateAction } from '../intermediate';
import type { AIView } from '../types';
import { sampleConsistentWorld } from './belief';
import { solveEndgame } from './endgameSolver';

function simulateRollout(
  initialHands: [Card[], Card[], Card[]],
  initialTrick: Trick,
  completedTricks: readonly Trick[],
  skat: readonly Card[],
  declarer: PlayerIndex,
  gameType: GameType,
): number {
  const hands: [Card[], Card[], Card[]] = [
    [...initialHands[0]],
    [...initialHands[1]],
    [...initialHands[2]],
  ];
  let trick: Trick = {
    ...initialTrick,
    plays: [...initialTrick.plays],
  };
  const doneTricks: Trick[] = [...completedTricks];

  let declarerPoints =
    gameType === 'null' ? 0 : skat.reduce((sum, c) => sum + CARD_POINTS[c.rank], 0);
  let declarerTricks = 0;

  for (const t of doneTricks) {
    if (t.winner === declarer) {
      declarerPoints += t.points ?? 0;
      declarerTricks += 1;
    }
  }

  while (doneTricks.length < 10) {
    const active = ((trick.leader + trick.plays.length) % 3) as PlayerIndex;
    const card = chooseHeuristicCard(
      hands[active],
      trick,
      doneTricks,
      active === declarer ? skat : null,
      active,
      declarer,
      gameType,
    );

    hands[active] = hands[active].filter((c) => c.id !== card.id);
    const nextPlays = [...trick.plays, { player: active, card }];

    if (nextPlays.length === 3) {
      const winner = determineTrickWinner(nextPlays, gameType);
      const pts = calculateTrickPoints(nextPlays);
      const finished: Trick = { ...trick, plays: nextPlays, winner, points: pts };
      doneTricks.push(finished);
      if (winner === declarer) {
        declarerPoints += pts;
        declarerTricks += 1;
        if (gameType === 'null') return 0;
      }
      trick = { index: doneTricks.length, leader: winner, plays: [] };
    } else {
      trick = { ...trick, plays: nextPlays };
    }
  }

  if (gameType === 'null') {
    return declarerTricks === 0 ? 1 : 0;
  }
  return declarerPoints;
}

export function decideStrongAction(view: AIView, seed: number): GameAction {
  if (view.phase !== 'TRICK_PLAY') {
    return decideIntermediateAction(view);
  }

  const player = view.player;
  const declarer = view.declarer!;
  const gameType = view.declaration!.gameType;
  const currentTrick = view.currentTrick!;
  const legal = getLegalCards(view.hand, currentTrick, gameType);

  if (legal.length === 1) {
    return { type: 'PLAY_CARD', player, cardId: legal[0].id };
  }

  const isDeclarer = player === declarer;
  const remainingCardsPerPlayer = view.hand.length;
  const useExactEndgame = remainingCardsPerPlayer <= 4;

  const sampleCount = useExactEndgame ? 10 : 14;
  const startTime = Date.now();
  const maxMs = 260;

  const totals = new Map<string, number>();
  for (const c of legal) totals.set(c.id, 0);

  let completedSamples = 0;

  for (let s = 0; s < sampleCount; s++) {
    if (s > 2 && Date.now() - startTime > maxMs) break;

    const world = sampleConsistentWorld(view, seed + s * 7919);

    for (const candidate of legal) {
      const handsAfter: [Card[], Card[], Card[]] = [
        [...world.hands[0]],
        [...world.hands[1]],
        [...world.hands[2]],
      ];
      handsAfter[player] = handsAfter[player].filter((c) => c.id !== candidate.id);

      const nextPlays = [...currentTrick.plays, { player, card: candidate }];
      let nextTrick: Trick;
      let nextDone = view.completedTricks;
      let extraPts = 0;
      let extraTricks = 0;

      if (nextPlays.length === 3) {
        const winner = determineTrickWinner(nextPlays, gameType);
        const pts = calculateTrickPoints(nextPlays);
        nextDone = [...view.completedTricks, { ...currentTrick, plays: nextPlays, winner, points: pts }];
        if (winner === declarer) {
          extraPts = pts;
          extraTricks = 1;
        }
        nextTrick = { index: nextDone.length, leader: winner, plays: [] };
      } else {
        nextTrick = { ...currentTrick, plays: nextPlays };
      }

      let declOutcome: number;

      if (useExactEndgame) {
        let declPts =
          gameType === 'null'
            ? 0
            : world.skat.reduce((sum, c) => sum + CARD_POINTS[c.rank], 0) + extraPts;
        let declTricks = extraTricks;
        for (const t of view.completedTricks) {
          if (t.winner === declarer) {
            declPts += t.points ?? 0;
            declTricks += 1;
          }
        }
        declOutcome = solveEndgame(
          {
            hands: handsAfter,
            currentTrick: nextTrick,
            declarer,
            gameType,
            declarerPointsSoFar: declPts,
            declarerTricksSoFar: declTricks,
          },
          -Infinity,
          Infinity,
          { remaining: 6000 },
        );
      } else {
        declOutcome = simulateRollout(
          handsAfter,
          nextTrick,
          nextDone,
          world.skat,
          declarer,
          gameType,
        );
      }

      const scoreValue =
        gameType === 'null'
          ? declOutcome * 100
          : declOutcome + (declOutcome >= 61 ? 40 : 0) + (declOutcome >= 90 ? 15 : 0);

      const playerUtility = isDeclarer ? scoreValue : -scoreValue;
      totals.set(candidate.id, (totals.get(candidate.id) ?? 0) + playerUtility);
    }

    completedSamples += 1;
  }

  let bestCard = legal[0];
  let bestScore = -Infinity;
  for (const c of legal) {
    const avg = (totals.get(c.id) ?? 0) / Math.max(1, completedSamples);
    if (avg > bestScore) {
      bestScore = avg;
      bestCard = c;
    }
  }

  return { type: 'PLAY_CARD', player, cardId: bestCard.id };
}
