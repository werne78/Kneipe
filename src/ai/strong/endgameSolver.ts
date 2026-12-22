import { CARD_POINTS } from '../../engine/deck';
import { calculateTrickPoints, determineTrickWinner, getLegalCards } from '../../engine/rules';
import type { Card, GameState, GameType, PlayerIndex, Trick } from '../../engine/types';

export interface EndgamePosition {
  readonly hands: readonly [readonly Card[], readonly Card[], readonly Card[]];
  readonly currentTrick: Trick;
  readonly declarer: PlayerIndex;
  readonly gameType: GameType;
  readonly declarerPointsSoFar: number;
  readonly declarerTricksSoFar: number;
}

export function solveEndgame(
  pos: EndgamePosition,
  alpha = -Infinity,
  beta = Infinity,
  nodeBudget = { remaining: 25000 },
): number {
  const activePlayer = ((pos.currentTrick.leader + pos.currentTrick.plays.length) %
    3) as PlayerIndex;
  const hand = pos.hands[activePlayer];

  if (hand.length === 0) {
    if (pos.gameType === 'null') {
      return pos.declarerTricksSoFar === 0 ? 1 : 0;
    }
    return pos.declarerPointsSoFar;
  }

  if (pos.gameType === 'null' && pos.declarerTricksSoFar > 0) {
    return 0;
  }

  if (nodeBudget.remaining <= 0) {
    return pos.gameType === 'null'
      ? pos.declarerTricksSoFar === 0
        ? 0.5
        : 0
      : pos.declarerPointsSoFar;
  }
  nodeBudget.remaining -= 1;

  const isMaximizing = activePlayer === pos.declarer;
  const legal = getLegalCards(hand, pos.currentTrick, pos.gameType);

  let bestVal = isMaximizing ? -Infinity : Infinity;
  let a = alpha;
  let b = beta;

  for (const card of legal) {
    const nextHands = [pos.hands[0], pos.hands[1], pos.hands[2]] as [
      readonly Card[],
      readonly Card[],
      readonly Card[],
    ];
    nextHands[activePlayer] = hand.filter((c) => c.id !== card.id);

    const nextPlays = [...pos.currentTrick.plays, { player: activePlayer, card }];
    let nextTrick: Trick;
    let nextPoints = pos.declarerPointsSoFar;
    let nextTricks = pos.declarerTricksSoFar;

    if (nextPlays.length === 3) {
      const winner = determineTrickWinner(nextPlays, pos.gameType);
      const pts = calculateTrickPoints(nextPlays);
      if (winner === pos.declarer) {
        nextPoints += pts;
        nextTricks += 1;
      }
      nextTrick = {
        index: pos.currentTrick.index + 1,
        leader: winner,
        plays: [],
      };
    } else {
      nextTrick = {
        ...pos.currentTrick,
        plays: nextPlays,
      };
    }

    const val = solveEndgame(
      {
        hands: nextHands,
        currentTrick: nextTrick,
        declarer: pos.declarer,
        gameType: pos.gameType,
        declarerPointsSoFar: nextPoints,
        declarerTricksSoFar: nextTricks,
      },
      a,
      b,
      nodeBudget,
    );

    if (isMaximizing) {
      if (val > bestVal) bestVal = val;
      if (bestVal > a) a = bestVal;
      if (b <= a) break;
    } else {
      if (val < bestVal) bestVal = val;
      if (bestVal < b) b = bestVal;
      if (b <= a) break;
    }
  }

  return bestVal;
}

export interface ClaimVerification {
  readonly allowed: boolean;
  readonly reason: string;
}

export function verifyClaimRest(state: GameState): ClaimVerification {
  if (
    state.phase !== 'TRICK_PLAY' ||
    !state.declaration ||
    state.declarer === null ||
    !state.currentTrick
  ) {
    return { allowed: false, reason: 'Aktuell läuft kein Stichspiel.' };
  }

  if (state.declaration.gameType === 'null') {
    return {
      allowed: false,
      reason: 'Im Nullspiel gibt es keinen „Rest gehört mir"-Anspruch.',
    };
  }

  const remainingTricks = 10 - state.completedTricks.length;
  if (remainingTricks > 5) {
    return {
      allowed: false,
      reason:
        '„Rest gehört mir" kann ab Stich 6 (höchstens 5 verbleibende Stiche) sicher geprüft werden.',
    };
  }

  const remainingPoints = [
    ...state.hands[0],
    ...state.hands[1],
    ...state.hands[2],
    ...state.currentTrick.plays.map((p) => p.card),
  ].reduce((sum, c) => sum + CARD_POINTS[c.rank], 0);

  let declarerPointsSoFar = state.skat.reduce((sum, c) => sum + CARD_POINTS[c.rank], 0);
  let declarerTricksSoFar = 0;
  for (const t of state.completedTricks) {
    if (t.winner === state.declarer) {
      declarerPointsSoFar += t.points ?? 0;
      declarerTricksSoFar += 1;
    }
  }

  const budget = { remaining: 60000 };
  const guaranteedPoints = solveEndgame(
    {
      hands: state.hands,
      currentTrick: state.currentTrick,
      declarer: state.declarer,
      gameType: state.declaration.gameType,
      declarerPointsSoFar,
      declarerTricksSoFar,
    },
    -Infinity,
    Infinity,
    budget,
  );

  if (budget.remaining <= 0) {
    return {
      allowed: false,
      reason: 'Die Stellung ist noch zu komplex für eine sichere Rest-Zusage — spiele noch einen Stich weiter.',
    };
  }

  if (guaranteedPoints >= declarerPointsSoFar + remainingPoints) {
    return {
      allowed: true,
      reason: 'Geprüft: Die Gegner können keinen weiteren Stich mehr machen.',
    };
  }

  return {
    allowed: false,
    reason:
      'Nicht alle Reststiche sind sicher — bei bester Gegenwehr können die Gegner noch mindestens einen Stich (oder Augen) gewinnen.',
  };
}
