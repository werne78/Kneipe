import { SUIT_BASE_VALUE, SUIT_NAMES, RANK_NAMES } from './deck';
import type { Card, Declaration, GameResult, GameType, PlayerIndex, Rank, SpitzenResult, Suit } from './types';

const UNTER_SEQUENCE: readonly Suit[] = ['eichel', 'gruen', 'herz', 'schellen'];
const TRUMP_SUIT_RANKS: readonly Rank[] = ['ass', '10', 'koenig', 'ober', '9', '8', '7'];

export function getNullBaseValue(declaration: Declaration): number {
  if (declaration.hand && declaration.ouvert) return 59;
  if (declaration.ouvert) return 46;
  if (declaration.hand) return 35;
  return 23;
}

export function getBaseValue(declaration: Declaration): number {
  if (declaration.gameType === 'null') {
    return getNullBaseValue(declaration);
  }
  if (declaration.gameType === 'grand') {
    return 24;
  }
  return SUIT_BASE_VALUE[declaration.gameType];
}

export function calculateSpitzen(
  declarerAllCards: readonly Card[],
  gameType: GameType,
): SpitzenResult | null {
  if (gameType === 'null') return null;

  const trumpSequence: { suit: Suit; rank: Rank; label: string }[] = UNTER_SEQUENCE.map(
    (suit) => ({
      suit,
      rank: 'unter' as Rank,
      label: `${SUIT_NAMES[suit]} Unter`,
    }),
  );

  if (gameType !== 'grand') {
    for (const rank of TRUMP_SUIT_RANKS) {
      trumpSequence.push({
        suit: gameType,
        rank,
        label: `${SUIT_NAMES[gameType]} ${RANK_NAMES[rank]}`,
      });
    }
  }

  const hasCard = (suit: Suit, rank: Rank) =>
    declarerAllCards.some((c) => c.suit === suit && c.rank === rank);

  const hasTop = hasCard(trumpSequence[0].suit, trumpSequence[0].rank);
  const type: 'mit' | 'ohne' = hasTop ? 'mit' : 'ohne';
  const matadors: string[] = [];

  for (const item of trumpSequence) {
    if (hasCard(item.suit, item.rank) === hasTop) {
      matadors.push(item.label);
    } else {
      break;
    }
  }

  return {
    type,
    count: matadors.length,
    matadors,
  };
}

export function calculateMinPossibleMultiplier(
  declaration: Declaration,
  spitzenCount: number,
): number {
  let mult = spitzenCount + 1;
  if (declaration.hand) mult += 1;
  if (declaration.schneiderAnnounced) mult += 2;
  if (declaration.schwarzAnnounced) mult += 2;
  if (declaration.ouvert) mult += 1;
  return mult;
}

export function calculateGameResult(params: {
  declarer: PlayerIndex;
  declaration: Declaration;
  bidValue: number;
  declarerAllCards: readonly Card[];
  declarerPoints: number;
  declarerTricks: number;
  endReason: 'normal' | 'claimed' | 'conceded';
}): GameResult {
  const {
    declarer,
    declaration,
    bidValue,
    declarerAllCards,
    declarerPoints,
    declarerTricks,
    endReason,
  } = params;

  const opponentPoints = 120 - declarerPoints;
  const baseValue = getBaseValue(declaration);

  if (declaration.gameType === 'null') {
    const overbid = baseValue < bidValue;
    const playedWon = endReason !== 'conceded' && declarerTricks === 0;
    const won = playedWon && !overbid;

    let finalScore: number;
    if (won) {
      finalScore = baseValue;
    } else if (overbid) {
      finalScore = -2 * Math.max(baseValue, bidValue);
    } else {
      finalScore = -2 * baseValue;
    }

    return {
      declarer,
      declaration,
      bidValue,
      won,
      overbid,
      declarerPoints,
      opponentPoints,
      declarerTricks,
      baseValue,
      spitzen: null,
      multiplier: 1,
      rawGameValue: baseValue,
      finalScore,
      schneiderAchieved: false,
      schwarzAchieved: false,
      endReason,
    };
  }

  const spitzen = calculateSpitzen(declarerAllCards, declaration.gameType)!;

  const declarerSchwarz = declarerTricks === 10;
  const opponentSchwarz = declarerTricks === 0;
  const declarerSchneider = declarerPoints >= 90 || declarerSchwarz;
  const opponentSchneider = declarerPoints <= 30 || opponentSchwarz;

  let playedWon = endReason !== 'conceded';
  if (playedWon) {
    if (declaration.ouvert || declaration.schwarzAnnounced) {
      playedWon = declarerSchwarz;
    } else if (declaration.schneiderAnnounced) {
      playedWon = declarerSchneider;
    } else {
      playedWon = declarerPoints >= 61;
    }
  }

  let multiplier = spitzen.count + 1;
  if (declaration.hand) multiplier += 1;

  const schneiderAchieved = playedWon ? declarerSchneider : opponentSchneider;
  const schwarzAchieved = playedWon ? declarerSchwarz : opponentSchwarz;

  if (declaration.ouvert) {
    multiplier += 5;
  } else if (declaration.schwarzAnnounced) {
    multiplier += 4;
  } else if (declaration.schneiderAnnounced) {
    multiplier += 2;
    if (schwarzAchieved) multiplier += 1;
  } else {
    if (schneiderAchieved) multiplier += 1;
    if (schwarzAchieved) multiplier += 1;
  }

  const rawGameValue = multiplier * baseValue;
  const overbid = rawGameValue < bidValue;
  const won = playedWon && !overbid;

  let finalScore: number;
  if (won) {
    finalScore = rawGameValue;
  } else if (overbid) {
    const requiredMult = Math.ceil(bidValue / baseValue);
    finalScore = -2 * requiredMult * baseValue;
  } else {
    finalScore = -2 * rawGameValue;
  }

  return {
    declarer,
    declaration,
    bidValue,
    won,
    overbid,
    declarerPoints,
    opponentPoints,
    declarerTricks,
    baseValue,
    spitzen,
    multiplier,
    rawGameValue,
    finalScore,
    schneiderAchieved,
    schwarzAchieved,
    endReason,
  };
}
