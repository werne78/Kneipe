import { CARD_POINTS, SUIT_NAMES, cardLabel } from '../../engine/deck';
import type { Card, Rank, Suit } from '../../engine/types';
import type {
  FourPlayerIndex,
  SchafkopfCall,
  SchafkopfGameType,
  SchafkopfTrick,
  SchafkopfTrickPlay,
} from './types';

export type SchafkopfEffectiveSuit = Suit | 'trump';

const SUIT_STRENGTH: Record<Suit, number> = {
  eichel: 4,
  gruen: 3,
  herz: 2,
  schellen: 1,
};

const RANK_STRENGTH: Record<Rank, number> = {
  ass: 7,
  '10': 6,
  koenig: 5,
  ober: 4,
  unter: 3,
  '9': 2,
  '8': 1,
  '7': 0,
};

export function getSoloSuit(gameType: SchafkopfGameType): Suit | null {
  switch (gameType) {
    case 'solo-eichel':
      return 'eichel';
    case 'solo-gruen':
      return 'gruen';
    case 'solo-herz':
      return 'herz';
    case 'solo-schellen':
      return 'schellen';
    default:
      return null;
  }
}

export function isSchafkopfTrump(card: Card, gameType: SchafkopfGameType): boolean {
  if (gameType === 'wenz') {
    return card.rank === 'unter';
  }
  if (card.rank === 'ober' || card.rank === 'unter') {
    return true;
  }
  const trumpSuit = gameType === 'sauspiel' ? 'herz' : getSoloSuit(gameType);
  return trumpSuit !== null && card.suit === trumpSuit;
}

export function getSchafkopfEffectiveSuit(
  card: Card,
  gameType: SchafkopfGameType,
): SchafkopfEffectiveSuit {
  return isSchafkopfTrump(card, gameType) ? 'trump' : card.suit;
}

export function getSchafkopfCardStrength(
  card: Card,
  ledEffective: SchafkopfEffectiveSuit,
  gameType: SchafkopfGameType,
): number {
  if (isSchafkopfTrump(card, gameType)) {
    if (card.rank === 'ober') return 200 + SUIT_STRENGTH[card.suit];
    if (card.rank === 'unter') return 100 + SUIT_STRENGTH[card.suit];
    return 50 + RANK_STRENGTH[card.rank];
  }
  if (card.suit === ledEffective) {
    return RANK_STRENGTH[card.rank];
  }
  return -1;
}

export function getCallableSuits(hand: readonly Card[]): Exclude<Suit, 'herz'>[] {
  const candidates: Exclude<Suit, 'herz'>[] = ['eichel', 'gruen', 'schellen'];
  return candidates.filter((suit) => {
    const suitCards = hand.filter((c) => !isSchafkopfTrump(c, 'sauspiel') && c.suit === suit);
    const hasAce = suitCards.some((c) => c.rank === 'ass');
    return suitCards.length > 0 && !hasAce;
  });
}

export function getSchafkopfLegalCards(
  hand: readonly Card[],
  currentTrick: SchafkopfTrick | null,
  call: SchafkopfCall,
  player: FourPlayerIndex,
  partner: FourPlayerIndex | null,
): Card[] {
  const gameType = call.gameType;
  const calledSuit = call.gameType === 'sauspiel' ? call.calledSuit : undefined;
  const isPartner = calledSuit !== undefined && player === partner;
  const calledAce = isPartner
    ? hand.find((c) => c.suit === calledSuit && c.rank === 'ass')
    : undefined;

  if (!currentTrick || currentTrick.plays.length === 0) {
    if (calledAce && calledSuit) {
      const sameSuitNonTrumps = hand.filter(
        (c) => !isSchafkopfTrump(c, 'sauspiel') && c.suit === calledSuit,
      );
      if (sameSuitNonTrumps.length < 4) {
        return hand.filter(
          (c) =>
            c.id === calledAce.id ||
            isSchafkopfTrump(c, 'sauspiel') ||
            c.suit !== calledSuit,
        );
      }
    }
    return [...hand];
  }

  const ledCard = currentTrick.plays[0].card;
  const ledEff = getSchafkopfEffectiveSuit(ledCard, gameType);

  if (calledAce && ledEff === calledSuit) {
    return [calledAce];
  }

  const matching = hand.filter((c) => getSchafkopfEffectiveSuit(c, gameType) === ledEff);
  if (matching.length > 0) {
    return matching;
  }

  if (calledAce && hand.length > 1) {
    return hand.filter((c) => c.id !== calledAce.id);
  }
  return [...hand];
}

export function determineSchafkopfTrickWinner(
  plays: readonly SchafkopfTrickPlay[],
  gameType: SchafkopfGameType,
): FourPlayerIndex {
  const ledEff = getSchafkopfEffectiveSuit(plays[0].card, gameType);
  let best = plays[0];
  let bestStr = getSchafkopfCardStrength(best.card, ledEff, gameType);

  for (let i = 1; i < plays.length; i++) {
    const str = getSchafkopfCardStrength(plays[i].card, ledEff, gameType);
    if (str > bestStr) {
      best = plays[i];
      bestStr = str;
    }
  }
  return best.player;
}

export function calculateSchafkopfTrickPoints(plays: readonly SchafkopfTrickPlay[]): number {
  return plays.reduce((sum, p) => sum + CARD_POINTS[p.card.rank], 0);
}

export function sortSchafkopfHand(
  cards: readonly Card[],
  gameType: SchafkopfGameType = 'sauspiel',
): Card[] {
  const suitOrder: Record<Suit, number> = {
    eichel: 0,
    gruen: 1,
    herz: 2,
    schellen: 3,
  };
  return [...cards].sort((a, b) => {
    const aT = isSchafkopfTrump(a, gameType);
    const bT = isSchafkopfTrump(b, gameType);
    if (aT && bT) {
      return (
        getSchafkopfCardStrength(b, 'trump', gameType) -
        getSchafkopfCardStrength(a, 'trump', gameType)
      );
    }
    if (aT) return -1;
    if (bT) return 1;
    const sDiff = suitOrder[a.suit] - suitOrder[b.suit];
    if (sDiff !== 0) return sDiff;
    return RANK_STRENGTH[b.rank] - RANK_STRENGTH[a.rank];
  });
}

export function formatSchafkopfCall(call: SchafkopfCall): string {
  switch (call.gameType) {
    case 'sauspiel':
      return `Sauspiel auf die ${SUIT_NAMES[call.calledSuit ?? 'eichel']}-Sau`;
    case 'wenz':
      return 'Wenz';
    case 'solo-eichel':
      return 'Eichel-Solo';
    case 'solo-gruen':
      return 'Grün-Solo';
    case 'solo-herz':
      return 'Herz-Solo';
    case 'solo-schellen':
      return 'Schellen-Solo';
  }
}

export function explainSchafkopfIllegalMove(
  card: Card,
  hand: readonly Card[],
  currentTrick: SchafkopfTrick | null,
  call: SchafkopfCall,
  player: FourPlayerIndex,
  partner: FourPlayerIndex | null,
): { title: string; summary: string; detail: string } | null {
  const legal = getSchafkopfLegalCards(hand, currentTrick, call, player, partner);
  if (legal.some((c) => c.id === card.id)) return null;

  const examples = legal.slice(0, 4).map(cardLabel).join(', ');
  const calledSuit = call.gameType === 'sauspiel' ? call.calledSuit : undefined;

  if (
    calledSuit &&
    player === partner &&
    card.suit === calledSuit &&
    card.rank === 'ass'
  ) {
    return {
      title: 'Rufsau-Regel',
      summary: `Die gerufene ${SUIT_NAMES[calledSuit]}-Sau darf nicht einfach abgeworfen werden.`,
      detail: `Als Partner im Sauspiel musst du die ${SUIT_NAMES[calledSuit]}-Sau für die gerufene Farbe behalten. Spielbar: ${examples}.`,
    };
  }

  if (currentTrick && currentTrick.plays.length > 0) {
    const led = currentTrick.plays[0].card;
    const ledEff = getSchafkopfEffectiveSuit(led, call.gameType);

    if (
      calledSuit &&
      player === partner &&
      ledEff === calledSuit &&
      hand.some((c) => c.suit === calledSuit && c.rank === 'ass')
    ) {
      return {
        title: 'Rufsau muss fallen',
        summary: `Es wurde ${SUIT_NAMES[calledSuit]} angespielt — du musst die Rufsau zugeben!`,
        detail: `Da ${SUIT_NAMES[calledSuit]} gesucht wurde, gilt im Schafkopf: Die gerufene Sau muss sofort zugegeben werden.`,
      };
    }

    if (ledEff === 'trump') {
      return {
        title: 'Trumpf muss bedient werden',
        summary: `Es wurde Trumpf angespielt (${cardLabel(led)}).`,
        detail:
          call.gameType === 'wenz'
            ? `Im Wenz sind nur die vier Unter Trumpf. Du hast noch Trumpf: ${examples}.`
            : `Im Schafkopf sind alle Ober, alle Unter und die Trumpffarbe Trumpf. Spielbar: ${examples}.`,
      };
    }

    return {
      title: `${SUIT_NAMES[ledEff]} muss bedient werden`,
      summary: `Es wurde ${SUIT_NAMES[ledEff]} angespielt (${cardLabel(led)}).`,
      detail: `Du musst die angespielte Farbe bedienen (Ober und Unter zählen als Trumpf, nicht als Farbe). Spielbar: ${examples}.`,
    };
  }

  return {
    title: 'Rufsau-Anspielregel',
    summary: `Die gerufene Farbe (${SUIT_NAMES[calledSuit ?? 'eichel']}) darfst du nur mit der Sau anspielen.`,
    detail: `Mit weniger als 4 Karten der Ruffarbe darfst du als Partner nicht „davonlaufen". Spielbar: ${examples}.`,
  };
}
