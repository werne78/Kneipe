import { getHinterhand, getMittelhand, getVorhand } from './deck';
import type { BiddingState, PlayerIndex } from './types';

export const VALID_BIDS: readonly number[] = [
  18, 20, 22, 23, 24, 27, 30, 33, 35, 36, 40, 44, 45, 46, 48, 50, 54, 55, 59,
  60, 63, 66, 70, 72, 77, 80, 81, 84, 88, 90, 96, 99, 100, 108, 110, 117, 120,
  121, 126, 130, 132, 135, 140, 144, 150, 154, 156, 160, 162, 168, 170, 176,
  180, 192, 204, 216, 240, 264,
];

export function getNextBid(currentBid: number): number | null {
  for (const bid of VALID_BIDS) {
    if (bid > currentBid) return bid;
  }
  return null;
}

export function isValidBidValue(value: number): boolean {
  return VALID_BIDS.includes(value);
}

export function createInitialBiddingState(dealer: PlayerIndex): BiddingState {
  const vh = getVorhand(dealer);
  const mh = getMittelhand(dealer);
  return {
    step: 'MH_VS_VH',
    teller: mh,
    listener: vh,
    currentBid: 0,
    highestBidder: null,
    awaitingResponse: false,
    passed: [],
    history: [],
  };
}

export function getActiveBidder(bidding: BiddingState): PlayerIndex {
  return bidding.awaitingResponse ? bidding.listener : bidding.teller;
}

export interface BiddingTransitionResult {
  readonly bidding: BiddingState;
  readonly done: boolean;
  readonly winner: PlayerIndex | null;
  readonly passedOut: boolean;
}

export function applyBid(
  bidding: BiddingState,
  _dealer: PlayerIndex,
  player: PlayerIndex,
  value: number,
): BiddingTransitionResult {
  if (bidding.awaitingResponse || player !== bidding.teller) {
    throw new Error(`Spieler ${player} ist nicht am Ansagen.`);
  }
  if (!isValidBidValue(value) || value <= bidding.currentBid) {
    throw new Error(`Ungültiger Reizwert ${value} (aktuell: ${bidding.currentBid}).`);
  }

  const history = [...bidding.history, { player, type: 'bid' as const, value }];

  if (bidding.step === 'VH_FINAL') {
    return {
      bidding: {
        ...bidding,
        currentBid: value,
        highestBidder: player,
        awaitingResponse: false,
        history,
      },
      done: true,
      winner: player,
      passedOut: false,
    };
  }

  return {
    bidding: {
      ...bidding,
      currentBid: value,
      highestBidder: player,
      awaitingResponse: true,
      history,
    },
    done: false,
    winner: null,
    passedOut: false,
  };
}

export function applyHold(
  bidding: BiddingState,
  player: PlayerIndex,
): BiddingTransitionResult {
  if (!bidding.awaitingResponse || player !== bidding.listener) {
    throw new Error(`Spieler ${player} ist nicht am Hören/Halten.`);
  }

  const history = [
    ...bidding.history,
    { player, type: 'hold' as const, value: bidding.currentBid },
  ];

  return {
    bidding: {
      ...bidding,
      highestBidder: player,
      awaitingResponse: false,
      history,
    },
    done: false,
    winner: null,
    passedOut: false,
  };
}

export function applyPass(
  bidding: BiddingState,
  dealer: PlayerIndex,
  player: PlayerIndex,
): BiddingTransitionResult {
  const active = getActiveBidder(bidding);
  if (player !== active) {
    throw new Error(`Spieler ${player} ist nicht an der Reihe.`);
  }

  const passed = [...bidding.passed, player];
  const history = [...bidding.history, { player, type: 'pass' as const }];
  const hh = getHinterhand(dealer);

  if (bidding.step === 'MH_VS_VH') {
    const winnerOfRound1 = player === bidding.teller ? bidding.listener : bidding.teller;
    return {
      bidding: {
        step: 'HH_VS_WINNER',
        teller: hh,
        listener: winnerOfRound1,
        currentBid: bidding.currentBid,
        highestBidder: bidding.currentBid > 0 ? winnerOfRound1 : null,
        awaitingResponse: false,
        passed,
        history,
      },
      done: false,
      winner: null,
      passedOut: false,
    };
  }

  if (bidding.step === 'HH_VS_WINNER') {
    const winnerOfRound2 = player === bidding.teller ? bidding.listener : bidding.teller;

    if (bidding.currentBid === 0) {
      return {
        bidding: {
          step: 'VH_FINAL',
          teller: winnerOfRound2,
          listener: winnerOfRound2,
          currentBid: 0,
          highestBidder: null,
          awaitingResponse: false,
          passed,
          history,
        },
        done: false,
        winner: null,
        passedOut: false,
      };
    }

    return {
      bidding: {
        ...bidding,
        highestBidder: winnerOfRound2,
        awaitingResponse: false,
        passed,
        history,
      },
      done: true,
      winner: winnerOfRound2,
      passedOut: false,
    };
  }

  return {
    bidding: {
      ...bidding,
      passed,
      history,
    },
    done: true,
    winner: null,
    passedOut: true,
  };
}
