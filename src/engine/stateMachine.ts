import { applyBid, applyHold, applyPass, createInitialBiddingState } from './bidding';
import { CARD_POINTS, dealCards, getVorhand, sortHand } from './deck';
import { calculateTrickPoints, determineTrickWinner, isCardLegal } from './rules';
import { calculateGameResult } from './scoring';
import type { Card, Declaration, GameAction, GameState, PlayerIndex, Trick } from './types';

export function createInitialGameState(
  dealer: PlayerIndex,
  seed: number = Date.now(),
): GameState {
  const { hands, skat } = dealCards(seed);
  return {
    seed,
    dealer,
    phase: 'BIDDING',
    hands: [sortHand(hands[0]), sortHand(hands[1]), sortHand(hands[2])],
    originalSkat: skat,
    skat,
    bidding: createInitialBiddingState(dealer),
    declarer: null,
    bidValue: 0,
    pickedUpSkat: false,
    declaration: null,
    currentTrick: null,
    completedTricks: [],
    result: null,
  };
}

export function getActivePlayer(state: GameState): PlayerIndex | null {
  switch (state.phase) {
    case 'BIDDING':
      return state.bidding.awaitingResponse
        ? state.bidding.listener
        : state.bidding.teller;
    case 'SKAT_DECISION':
    case 'DISCARDING':
    case 'DECLARATION':
      return state.declarer;
    case 'TRICK_PLAY': {
      if (!state.currentTrick) return null;
      return ((state.currentTrick.leader + state.currentTrick.plays.length) % 3) as PlayerIndex;
    }
    case 'PASSED_OUT':
    case 'SCORING':
      return null;
  }
}

export function validateDeclaration(declaration: Declaration, pickedUpSkat: boolean): string | null {
  if (pickedUpSkat && declaration.hand) {
    return 'Handspiel ist nach Aufnahme des Skats nicht mehr möglich.';
  }
  if (!pickedUpSkat && !declaration.hand) {
    return 'Ohne Skataufnahme muss als Handspiel angesagt werden.';
  }
  if (declaration.gameType === 'null') {
    if (declaration.schneiderAnnounced || declaration.schwarzAnnounced) {
      return 'Bei Null gibt es kein Schneider oder Schwarz.';
    }
    return null;
  }
  if (declaration.schneiderAnnounced && !declaration.hand) {
    return 'Schneider angesagt ist nur im Handspiel erlaubt.';
  }
  if (declaration.schwarzAnnounced && (!declaration.hand || !declaration.schneiderAnnounced)) {
    return 'Schwarz angesagt erfordert Handspiel und Schneider angesagt.';
  }
  if (declaration.ouvert && (!declaration.hand || !declaration.schneiderAnnounced || !declaration.schwarzAnnounced)) {
    return 'Ouvert im Farb- oder Grandspiel erfordert Hand, Schneider und Schwarz angesagt.';
  }
  return null;
}

function finalizeGame(
  state: GameState,
  completedTricks: readonly Trick[],
  endReason: 'normal' | 'claimed' | 'conceded',
  extraDeclarerPoints = 0,
  extraDeclarerTricks = 0,
): GameState {
  const declarer = state.declarer!;
  const declaration = state.declaration!;

  let declarerPoints = extraDeclarerPoints;
  let declarerTricks = extraDeclarerTricks;

  for (const trick of completedTricks) {
    if (trick.winner === declarer) {
      declarerPoints += trick.points ?? 0;
      declarerTricks += 1;
    }
  }

  const skatPoints = state.skat.reduce((sum, c) => sum + CARD_POINTS[c.rank], 0);
  if (declaration.gameType !== 'null') {
    declarerPoints += skatPoints;
  }

  const declarerPlayedCards: Card[] = [];
  for (const trick of completedTricks) {
    for (const play of trick.plays) {
      if (play.player === declarer) {
        declarerPlayedCards.push(play.card);
      }
    }
  }
  if (state.currentTrick) {
    for (const play of state.currentTrick.plays) {
      if (play.player === declarer) {
        declarerPlayedCards.push(play.card);
      }
    }
  }
  const declarerAllCards: Card[] = [
    ...declarerPlayedCards,
    ...state.hands[declarer],
    ...state.skat,
  ];

  const result = calculateGameResult({
    declarer,
    declaration,
    bidValue: state.bidValue,
    declarerAllCards,
    declarerPoints,
    declarerTricks,
    endReason,
  });

  return {
    ...state,
    phase: 'SCORING',
    currentTrick: null,
    completedTricks,
    result,
  };
}

export function dispatchAction(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'BID': {
      if (state.phase !== 'BIDDING') throw new Error('Nicht in der Reizphase.');
      const next = applyBid(state.bidding, state.dealer, action.player, action.value);
      if (next.done && next.winner !== null) {
        return {
          ...state,
          phase: 'SKAT_DECISION',
          bidding: next.bidding,
          declarer: next.winner,
          bidValue: next.bidding.currentBid,
        };
      }
      return { ...state, bidding: next.bidding };
    }

    case 'HOLD': {
      if (state.phase !== 'BIDDING') throw new Error('Nicht in der Reizphase.');
      const next = applyHold(state.bidding, action.player);
      return { ...state, bidding: next.bidding };
    }

    case 'PASS': {
      if (state.phase !== 'BIDDING') throw new Error('Nicht in der Reizphase.');
      const next = applyPass(state.bidding, state.dealer, action.player);
      if (next.passedOut) {
        return { ...state, phase: 'PASSED_OUT', bidding: next.bidding };
      }
      if (next.done && next.winner !== null) {
        return {
          ...state,
          phase: 'SKAT_DECISION',
          bidding: next.bidding,
          declarer: next.winner,
          bidValue: next.bidding.currentBid,
        };
      }
      return { ...state, bidding: next.bidding };
    }

    case 'PICK_UP_SKAT': {
      if (state.phase !== 'SKAT_DECISION' || action.player !== state.declarer) {
        throw new Error('Skat kann jetzt nicht aufgenommen werden.');
      }
      const nextHands = [...state.hands] as [readonly Card[], readonly Card[], readonly Card[]];
      nextHands[action.player] = sortHand([...state.hands[action.player], ...state.skat]);
      return {
        ...state,
        phase: 'DISCARDING',
        hands: nextHands,
        skat: [],
        pickedUpSkat: true,
      };
    }

    case 'PLAY_HAND': {
      if (state.phase !== 'SKAT_DECISION' || action.player !== state.declarer) {
        throw new Error('Handspiel kann jetzt nicht gewählt werden.');
      }
      return {
        ...state,
        phase: 'DECLARATION',
        pickedUpSkat: false,
      };
    }

    case 'DISCARD': {
      if (state.phase !== 'DISCARDING' || action.player !== state.declarer) {
        throw new Error('Drücken ist jetzt nicht erlaubt.');
      }
      const [id1, id2] = action.cards;
      if (id1 === id2) throw new Error('Es müssen zwei verschiedene Karten gedrückt werden.');

      const hand = state.hands[action.player];
      const c1 = hand.find((c) => c.id === id1);
      const c2 = hand.find((c) => c.id === id2);
      if (!c1 || !c2) throw new Error('Gedrückte Karten sind nicht auf der Hand.');

      const remaining = hand.filter((c) => c.id !== id1 && c.id !== id2);
      const nextHands = [...state.hands] as [readonly Card[], readonly Card[], readonly Card[]];
      nextHands[action.player] = sortHand(remaining);

      return {
        ...state,
        phase: 'DECLARATION',
        hands: nextHands,
        skat: [c1, c2],
      };
    }

    case 'DECLARE': {
      if (state.phase !== 'DECLARATION' || action.player !== state.declarer) {
        throw new Error('Spielansage ist jetzt nicht erlaubt.');
      }
      const err = validateDeclaration(action.declaration, state.pickedUpSkat);
      if (err) throw new Error(err);

      const gameType = action.declaration.gameType;
      const sortedHands: [readonly Card[], readonly Card[], readonly Card[]] = [
        sortHand(state.hands[0], gameType),
        sortHand(state.hands[1], gameType),
        sortHand(state.hands[2], gameType),
      ];

      const leader = getVorhand(state.dealer);
      return {
        ...state,
        phase: 'TRICK_PLAY',
        hands: sortedHands,
        declaration: action.declaration,
        currentTrick: {
          index: 0,
          leader,
          plays: [],
        },
      };
    }

    case 'PLAY_CARD': {
      if (state.phase !== 'TRICK_PLAY' || !state.currentTrick || !state.declaration) {
        throw new Error('Kein laufendes Stichspiel.');
      }
      const expectedPlayer = getActivePlayer(state);
      if (action.player !== expectedPlayer) {
        throw new Error(`Spieler ${action.player} ist nicht am Zug (erwartet: ${expectedPlayer}).`);
      }

      const hand = state.hands[action.player];
      const card = hand.find((c) => c.id === action.cardId);
      if (!card) throw new Error(`Karte ${action.cardId} ist nicht auf der Hand.`);

      const gameType = state.declaration.gameType;
      if (!isCardLegal(card, hand, state.currentTrick, gameType)) {
        throw new Error(`Karte ${action.cardId} verstößt gegen die Bedienpflicht.`);
      }

      const nextHands = [...state.hands] as [readonly Card[], readonly Card[], readonly Card[]];
      nextHands[action.player] = hand.filter((c) => c.id !== action.cardId);

      const nextPlays = [...state.currentTrick.plays, { player: action.player, card }];

      if (nextPlays.length < 3) {
        return {
          ...state,
          hands: nextHands,
          currentTrick: {
            ...state.currentTrick,
            plays: nextPlays,
          },
        };
      }

      const winner = determineTrickWinner(nextPlays, gameType);
      const points = calculateTrickPoints(nextPlays);
      const finishedTrick: Trick = {
        ...state.currentTrick,
        plays: nextPlays,
        winner,
        points,
      };
      const completedTricks = [...state.completedTricks, finishedTrick];

      const nullLostEarly =
        gameType === 'null' && winner === state.declarer;

      if (completedTricks.length === 10 || nullLostEarly) {
        return finalizeGame(
          { ...state, hands: nextHands, currentTrick: null },
          completedTricks,
          'normal',
        );
      }

      return {
        ...state,
        hands: nextHands,
        completedTricks,
        currentTrick: {
          index: completedTricks.length,
          leader: winner,
          plays: [],
        },
      };
    }

    case 'CLAIM_REST': {
      if (state.phase !== 'TRICK_PLAY' || !state.declaration || action.player !== state.declarer) {
        throw new Error('Rest-Anspruch ist nur für den Alleinspieler im Stichspiel möglich.');
      }
      const remainingCards: Card[] = [
        ...state.hands[0],
        ...state.hands[1],
        ...state.hands[2],
        ...(state.currentTrick?.plays.map((p) => p.card) ?? []),
      ];
      const extraPoints = remainingCards.reduce((sum, c) => sum + CARD_POINTS[c.rank], 0);
      const extraTricks = 10 - state.completedTricks.length;
      return finalizeGame(state, state.completedTricks, 'claimed', extraPoints, extraTricks);
    }

    case 'CONCEDE': {
      if (
        (state.phase !== 'TRICK_PLAY' && state.phase !== 'DECLARATION') ||
        action.player !== state.declarer
      ) {
        throw new Error('Aufgeben ist nur für den Alleinspieler möglich.');
      }
      if (!state.declaration) {
        throw new Error('Vor dem Aufgeben muss eine Spielansage vorliegen.');
      }
      return finalizeGame(state, state.completedTricks, 'conceded');
    }
  }
}
