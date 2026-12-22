import { cardLabel, SUIT_NAMES } from '../engine/deck';
import { getEffectiveSuit, getLegalCards, isTrump } from '../engine/rules';
import type { Card, GameType, Trick } from '../engine/types';
import type { IllegalMoveExplanation } from './types';

export function explainIllegalMove(
  card: Card,
  hand: readonly Card[],
  currentTrick: Trick | null,
  gameType: GameType,
): IllegalMoveExplanation | null {
  if (!currentTrick || currentTrick.plays.length === 0) return null;

  const legalCards = getLegalCards(hand, currentTrick, gameType);
  if (legalCards.some((c) => c.id === card.id)) {
    return null;
  }

  const ledCard = currentTrick.plays[0].card;
  const ledEffective = getEffectiveSuit(ledCard, gameType);
  const legalExamples = legalCards.slice(0, 4).map(cardLabel);
  const examplesText =
    legalExamples.join(', ') + (legalCards.length > 4 ? ` (+${legalCards.length - 4} weitere)` : '');

  if (
    ledEffective !== 'trump' &&
    gameType !== 'null' &&
    card.rank === 'unter' &&
    card.suit === ledEffective
  ) {
    return {
      ruleId: 'UNTER_IST_TRUMPF',
      title: 'Unter zählt als Trumpf',
      summary: `${cardLabel(card)} ist Trumpf und bedient kein ${SUIT_NAMES[ledEffective]}.`,
      detail: `Es wurde ${SUIT_NAMES[ledEffective]} (${cardLabel(ledCard)}) angespielt. Im ${
        gameType === 'grand' ? 'Grand' : `${SUIT_NAMES[gameType]}-Spiel`
      } gehören alle vier Unter zu den Trümpfen und nicht mehr zu ihrer gedruckten Farbe. Du hast noch echte ${
        SUIT_NAMES[ledEffective]
      }-Karten auf der Hand: ${examplesText}.`,
      legalExamples,
    };
  }

  if (ledEffective === 'trump') {
    if (gameType === 'grand') {
      return {
        ruleId: 'BEDIENPFLICHT_TRUMPF_GRAND',
        title: 'Trumpf (Unter) muss bedient werden',
        summary: `Es wurde ein Unter angespielt — du musst einen Unter zugeben.`,
        detail: `Im Grand sind ausschließlich die vier Unter Trumpf. Da ${cardLabel(
          ledCard,
        )} angespielt wurde und du noch Trumpf hältst, gilt Bedienpflicht. Spielbar: ${examplesText}.`,
        legalExamples,
      };
    }

    const trumpSuitName = SUIT_NAMES[gameType as keyof typeof SUIT_NAMES];
    const clickedIsSamePrintSuit = !isTrump(card, gameType);
    return {
      ruleId: 'BEDIENPFLICHT_TRUMPF_FARBE',
      title: 'Trumpf muss bedient werden',
      summary: `Es wurde Trumpf angespielt (${cardLabel(ledCard)}).`,
      detail: `Im ${trumpSuitName}-Spiel sind alle vier Unter und alle ${trumpSuitName}-Karten Trumpf. ${
        clickedIsSamePrintSuit ? `${cardLabel(card)} ist kein Trumpf. ` : ''
      }Da du noch Trumpf auf der Hand hast, musst du Trumpf bedienen: ${examplesText}.`,
      legalExamples,
    };
  }

  const suitName = SUIT_NAMES[ledEffective];
  return {
    ruleId: 'BEDIENPFLICHT_FARBE',
    title: `${suitName} muss bedient werden`,
    summary: `Es wurde ${suitName} angespielt (${cardLabel(ledCard)}).`,
    detail: `Nach der Bedienpflicht (ISkO) musst du ${suitName} zugeben, solange du noch ${suitName} auf der Hand hast. ${
      gameType === 'null'
        ? 'Im Nullspiel gibt es keine Trümpfe; alle Karten gehören zu ihrer Farbe.'
        : ''
    } Spielbar: ${examplesText}.`.trim(),
    legalExamples,
  };
}
