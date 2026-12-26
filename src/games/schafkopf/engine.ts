import { createDeck, shuffleDeck } from '../../engine/deck';
import type { Card, Suit } from '../../engine/types';
import {
  calculateSchafkopfTrickPoints,
  determineSchafkopfTrickWinner,
  getSchafkopfCardStrength,
  getSchafkopfLegalCards,
  getSoloSuit,
  isSchafkopfTrump,
  sortSchafkopfHand,
} from './rules';
import type {
  FourPlayerIndex,
  SchafkopfAction,
  SchafkopfCall,
  SchafkopfResult,
  SchafkopfState,
  SchafkopfTrick,
} from './types';

function countLaufende(teamCards: readonly Card[], call: SchafkopfCall): number {
  const trumpSequence: { suit: Suit; rank: Card['rank'] }[] = [];
  const suits: Suit[] = ['eichel', 'gruen', 'herz', 'schellen'];

  if (call.gameType === 'wenz') {
    for (const s of suits) trumpSequence.push({ suit: s, rank: 'unter' });
  } else {
    for (const s of suits) trumpSequence.push({ suit: s, rank: 'ober' });
    for (const s of suits) trumpSequence.push({ suit: s, rank: 'unter' });
    const trumpSuit = call.gameType === 'sauspiel' ? 'herz' : getSoloSuit(call.gameType)!;
    for (const r of ['ass', '10', 'koenig', '9', '8', '7'] as const) {
      trumpSequence.push({ suit: trumpSuit, rank: r });
    }
  }

  const has = (s: Suit, r: Card['rank']) =>
    teamCards.some((c) => c.suit === s && c.rank === r);

  const hasTop = has(trumpSequence[0].suit, trumpSequence[0].rank);
  let count = 0;
  for (const item of trumpSequence) {
    if (has(item.suit, item.rank) === hasTop) count++;
    else break;
  }

  const minRequired = call.gameType === 'wenz' ? 2 : 3;
  return count >= minRequired ? count : 0;
}

export function createInitialSchafkopfState(
  dealer: FourPlayerIndex,
  seed: number = Date.now(),
): SchafkopfState {
  const shuffled = shuffleDeck(createDeck(), seed);
  const hands: [Card[], Card[], Card[], Card[]] = [
    sortSchafkopfHand(shuffled.slice(0, 8)),
    sortSchafkopfHand(shuffled.slice(8, 16)),
    sortSchafkopfHand(shuffled.slice(16, 24)),
    sortSchafkopfHand(shuffled.slice(24, 32)),
  ];

  const callingOrder: FourPlayerIndex[] = [
    ((dealer + 1) % 4) as FourPlayerIndex,
    ((dealer + 2) % 4) as FourPlayerIndex,
    ((dealer + 3) % 4) as FourPlayerIndex,
    dealer,
  ];

  return {
    seed,
    dealer,
    phase: 'CALLING',
    hands,
    callingOrder,
    callingIndex: 0,
    call: null,
    partner: null,
    partnerRevealed: false,
    currentTrick: null,
    completedTricks: [],
    result: null,
  };
}

export function getActiveSchafkopfPlayer(state: SchafkopfState): FourPlayerIndex | null {
  if (state.phase === 'CALLING') {
    return state.callingOrder[state.callingIndex] ?? null;
  }
  if (state.phase === 'TRICK_PLAY' && state.currentTrick) {
    return ((state.currentTrick.leader + state.currentTrick.plays.length) %
      4) as FourPlayerIndex;
  }
  return null;
}

function finalizeSchafkopf(
  state: SchafkopfState,
  completedTricks: readonly SchafkopfTrick[],
): SchafkopfState {
  const call = state.call!;
  const declarerTeam: FourPlayerIndex[] =
    call.gameType === 'sauspiel' && state.partner !== null
      ? [call.player, state.partner]
      : [call.player];

  let declarerPoints = 0;
  let declarerTricks = 0;
  const declarerTeamCards: Card[] = [];

  for (const trick of completedTricks) {
    if (trick.winner !== undefined && declarerTeam.includes(trick.winner)) {
      declarerPoints += trick.points ?? 0;
      declarerTricks += 1;
    }
    for (const play of trick.plays) {
      if (declarerTeam.includes(play.player)) {
        declarerTeamCards.push(play.card);
      }
    }
  }

  const opponentPoints = 120 - declarerPoints;
  const declarerWon = declarerPoints >= 61;
  const schwarz = declarerWon ? declarerTricks === 8 : declarerTricks === 0;
  const schneider = declarerWon
    ? declarerPoints >= 91 || schwarz
    : declarerPoints <= 30 || schwarz;
  const laufende = countLaufende(declarerTeamCards, call);

  const isSolo = call.gameType !== 'sauspiel';
  const baseTariff = isSolo ? 50 : 10;
  const tariffPerPlayer =
    baseTariff + (schneider ? 10 : 0) + (schwarz ? 10 : 0) + laufende * 10;

  const deltas: [number, number, number, number] = [0, 0, 0, 0];
  if (isSolo) {
    const sign = declarerWon ? 1 : -1;
    for (let p = 0; p < 4; p++) {
      deltas[p] = p === call.player ? sign * tariffPerPlayer * 3 : -sign * tariffPerPlayer;
    }
  } else {
    const sign = declarerWon ? 1 : -1;
    for (let p = 0; p < 4; p++) {
      deltas[p] = declarerTeam.includes(p as FourPlayerIndex)
        ? sign * tariffPerPlayer
        : -sign * tariffPerPlayer;
    }
  }

  const result: SchafkopfResult = {
    call,
    declarerTeam,
    declarerPoints,
    opponentPoints,
    declarerWon,
    schneider,
    schwarz,
    laufende,
    tariffPerPlayer,
    deltas,
  };

  return {
    ...state,
    phase: 'SCORING',
    partnerRevealed: true,
    currentTrick: null,
    completedTricks,
    result,
  };
}

export function dispatchSchafkopfAction(
  state: SchafkopfState,
  action: SchafkopfAction,
): SchafkopfState {
  switch (action.type) {
    case 'PASS_CALL': {
      if (state.phase !== 'CALLING') throw new Error('Nicht in der Ansagephase.');
      const nextIndex = state.callingIndex + 1;
      if (nextIndex >= 4) {
        return { ...state, phase: 'PASSED_OUT' };
      }
      return { ...state, callingIndex: nextIndex };
    }

    case 'MAKE_CALL': {
      if (state.phase !== 'CALLING') throw new Error('Nicht in der Ansagephase.');
      const call = action.call;
      let partner: FourPlayerIndex | null = null;

      if (call.gameType === 'sauspiel') {
        if (!call.calledSuit) throw new Error('Ruffarbe fehlt beim Sauspiel.');
        for (let p = 0; p < 4; p++) {
          if (
            state.hands[p].some(
              (c) => c.suit === call.calledSuit && c.rank === 'ass',
            )
          ) {
            partner = p as FourPlayerIndex;
            break;
          }
        }
      }

      const sortedHands: [Card[], Card[], Card[], Card[]] = [
        sortSchafkopfHand(state.hands[0], call.gameType),
        sortSchafkopfHand(state.hands[1], call.gameType),
        sortSchafkopfHand(state.hands[2], call.gameType),
        sortSchafkopfHand(state.hands[3], call.gameType),
      ];

      const leader = ((state.dealer + 1) % 4) as FourPlayerIndex;
      return {
        ...state,
        phase: 'TRICK_PLAY',
        hands: sortedHands,
        call,
        partner,
        partnerRevealed: call.gameType !== 'sauspiel',
        currentTrick: {
          index: 0,
          leader,
          plays: [],
        },
      };
    }

    case 'PLAY_CARD': {
      if (state.phase !== 'TRICK_PLAY' || !state.currentTrick || !state.call) {
        throw new Error('Kein laufendes Stichspiel.');
      }
      const expected = getActiveSchafkopfPlayer(state);
      if (action.player !== expected) {
        throw new Error(`Spieler ${action.player} ist nicht am Zug.`);
      }

      const hand = state.hands[action.player];
      const card = hand.find((c) => c.id === action.cardId);
      if (!card) throw new Error('Karte nicht auf der Hand.');

      const legal = getSchafkopfLegalCards(
        hand,
        state.currentTrick,
        state.call,
        action.player,
        state.partner,
      );
      if (!legal.some((c) => c.id === card.id)) {
        throw new Error('Regelwidriger Zug im Schafkopf.');
      }

      const nextHands = [...state.hands] as [
        readonly Card[],
        readonly Card[],
        readonly Card[],
        readonly Card[],
      ];
      nextHands[action.player] = hand.filter((c) => c.id !== card.id);

      const nextPlays = [...state.currentTrick.plays, { player: action.player, card }];
      const revealedNow =
        state.partnerRevealed ||
        (state.call.gameType === 'sauspiel' &&
          card.suit === state.call.calledSuit &&
          card.rank === 'ass');

      if (nextPlays.length < 4) {
        return {
          ...state,
          hands: nextHands,
          partnerRevealed: revealedNow,
          currentTrick: {
            ...state.currentTrick,
            plays: nextPlays,
          },
        };
      }

      const winner = determineSchafkopfTrickWinner(nextPlays, state.call.gameType);
      const points = calculateSchafkopfTrickPoints(nextPlays);
      const finished: SchafkopfTrick = {
        ...state.currentTrick,
        plays: nextPlays,
        winner,
        points,
      };
      const completedTricks = [...state.completedTricks, finished];

      if (completedTricks.length === 8) {
        return finalizeSchafkopf(
          {
            ...state,
            hands: nextHands,
            partnerRevealed: true,
            currentTrick: null,
          },
          completedTricks,
        );
      }

      return {
        ...state,
        hands: nextHands,
        partnerRevealed: revealedNow,
        completedTricks,
        currentTrick: {
          index: completedTricks.length,
          leader: winner,
          plays: [],
        },
      };
    }
  }
}

export { getSchafkopfCardStrength, isSchafkopfTrump };
