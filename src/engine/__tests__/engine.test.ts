import { describe, expect, it } from 'vitest';
import {
  createInitialBiddingState,
  getNextBid,
  VALID_BIDS,
} from '../bidding';
import { CARD_POINTS, createDeck, dealCards, getHinterhand, getMittelhand, getVorhand } from '../deck';
import { determineTrickWinner, getLegalCards, isTrump } from '../rules';
import { calculateGameResult, calculateSpitzen } from '../scoring';
import { createInitialGameState, dispatchAction, getActivePlayer } from '../stateMachine';
import type { Card, CardId, Suit, Rank } from '../types';

function card(suit: Suit, rank: Rank): Card {
  return { id: `${suit}-${rank}` as CardId, suit, rank };
}

describe('Deck & Dealing', () => {
  it('hat 32 Karten mit exakt 120 Augen', () => {
    const deck = createDeck();
    expect(deck).toHaveLength(32);
    const totalPoints = deck.reduce((sum, c) => sum + CARD_POINTS[c.rank], 0);
    expect(totalPoints).toBe(120);
  });

  it('verteilt 3x10 Karten und 2 Skat deterministisch', () => {
    const d1 = dealCards(42);
    const d2 = dealCards(42);
    expect(d1.hands[0]).toHaveLength(10);
    expect(d1.hands[1]).toHaveLength(10);
    expect(d1.hands[2]).toHaveLength(10);
    expect(d1.skat).toHaveLength(2);
    expect(d1.hands[0].map((c) => c.id)).toEqual(d2.hands[0].map((c) => c.id));
  });
});

describe('ISkO Reizen (Bidding)', () => {
  it('liefert offizielle Reizwerte in korrekter Folge', () => {
    expect(VALID_BIDS.slice(0, 10)).toEqual([18, 20, 22, 23, 24, 27, 30, 33, 35, 36]);
    expect(getNextBid(0)).toBe(18);
    expect(getNextBid(18)).toBe(20);
    expect(getNextBid(22)).toBe(23);
  });

  it('führt zu PASSED_OUT wenn alle drei passen', () => {
    let state = createInitialGameState(0, 100);
    expect(getVorhand(0)).toBe(1);
    expect(getMittelhand(0)).toBe(2);
    expect(getHinterhand(0)).toBe(0);
    expect(getActivePlayer(state)).toBe(2);

    state = dispatchAction(state, { type: 'PASS', player: 2 });
    expect(getActivePlayer(state)).toBe(0);
    state = dispatchAction(state, { type: 'PASS', player: 0 });
    expect(state.bidding.step).toBe('VH_FINAL');
    expect(getActivePlayer(state)).toBe(1);
    state = dispatchAction(state, { type: 'PASS', player: 1 });
    expect(state.phase).toBe('PASSED_OUT');
  });

  it('lässt Vorhand mit 18 spielen wenn MH und HH passen', () => {
    let state = createInitialGameState(0, 100);
    state = dispatchAction(state, { type: 'PASS', player: 2 });
    state = dispatchAction(state, { type: 'PASS', player: 0 });
    state = dispatchAction(state, { type: 'BID', player: 1, value: 18 });
    expect(state.phase).toBe('SKAT_DECISION');
    expect(state.declarer).toBe(1);
    expect(state.bidValue).toBe(18);
  });

  it('handhabt vollständiges Reizen zwischen MH, VH und HH korrekt', () => {
    let state = createInitialGameState(0, 101);
    state = dispatchAction(state, { type: 'BID', player: 2, value: 18 });
    expect(getActivePlayer(state)).toBe(1);
    state = dispatchAction(state, { type: 'HOLD', player: 1 });
    state = dispatchAction(state, { type: 'BID', player: 2, value: 20 });
    state = dispatchAction(state, { type: 'PASS', player: 1 });
    expect(state.bidding.step).toBe('HH_VS_WINNER');
    expect(getActivePlayer(state)).toBe(0);
    state = dispatchAction(state, { type: 'BID', player: 0, value: 22 });
    state = dispatchAction(state, { type: 'PASS', player: 2 });
    expect(state.phase).toBe('SKAT_DECISION');
    expect(state.declarer).toBe(0);
    expect(state.bidValue).toBe(22);
  });

  it('initialisiert korrekte Rollen im BiddingState', () => {
    const b = createInitialBiddingState(2);
    expect(b.teller).toBe(1);
    expect(b.listener).toBe(0);
  });
});

describe('ISkO Bedienpflicht & Stichwertung', () => {
  it('erkennt Unter als Trumpf bei Farbspiel und Grand, aber nicht bei Null', () => {
    const eichelUnter = card('eichel', 'unter');
    const herzAss = card('herz', 'ass');

    expect(isTrump(eichelUnter, 'schellen')).toBe(true);
    expect(isTrump(eichelUnter, 'grand')).toBe(true);
    expect(isTrump(eichelUnter, 'null')).toBe(false);
    expect(isTrump(herzAss, 'herz')).toBe(true);
    expect(isTrump(herzAss, 'grand')).toBe(false);
  });

  it('erzwingt Trumpf-Bedienpflicht wenn ein Unter angespielt wird', () => {
    const hand = [card('eichel', 'ass'), card('schellen', 'unter'), card('herz', '7')];
    const trick = {
      index: 0,
      leader: 0 as const,
      plays: [{ player: 0 as const, card: card('gruen', 'unter') }],
    };
    const legal = getLegalCards(hand, trick, 'herz');
    expect(legal.map((c) => c.id).sort()).toEqual(['herz-7', 'schellen-unter']);
  });

  it('wertet Null-Rangfolge korrekt (10 unter Unter)', () => {
    const plays = [
      { player: 0 as const, card: card('eichel', '10') },
      { player: 1 as const, card: card('eichel', 'unter') },
      { player: 2 as const, card: card('eichel', '9') },
    ];
    expect(determineTrickWinner(plays, 'null')).toBe(1);
  });

  it('wertet Farbspiel-Stich mit Trumpf-Stechen korrekt', () => {
    const plays = [
      { player: 0 as const, card: card('eichel', 'ass') },
      { player: 1 as const, card: card('schellen', '7') },
      { player: 2 as const, card: card('eichel', '10') },
    ];
    expect(determineTrickWinner(plays, 'schellen')).toBe(1);
  });
});

describe('ISkO Spitzen & Abrechnung', () => {
  it('berechnet Mit 2 und Ohne 3 korrekt', () => {
    const withTwo = [card('eichel', 'unter'), card('gruen', 'unter'), card('schellen', 'unter')];
    expect(calculateSpitzen(withTwo, 'eichel')?.type).toBe('mit');
    expect(calculateSpitzen(withTwo, 'eichel')?.count).toBe(2);

    const withoutThree = [card('schellen', 'unter'), card('herz', 'ass')];
    expect(calculateSpitzen(withoutThree, 'herz')?.type).toBe('ohne');
    expect(calculateSpitzen(withoutThree, 'herz')?.count).toBe(3);
  });

  it('rechnet normales gewonnenes Farbspiel korrekt ab', () => {
    const cards = [card('eichel', 'unter'), card('gruen', 'unter'), card('herz', 'ass')];
    const res = calculateGameResult({
      declarer: 0,
      declaration: {
        gameType: 'herz',
        hand: false,
        schneiderAnnounced: false,
        schwarzAnnounced: false,
        ouvert: false,
      },
      bidValue: 20,
      declarerAllCards: cards,
      declarerPoints: 72,
      declarerTricks: 6,
      endReason: 'normal',
    });
    expect(res.won).toBe(true);
    expect(res.overbid).toBe(false);
    expect(res.finalScore).toBe(30);
  });

  it('erkennt Überreizen und rechnet doppelt ab', () => {
    const cards = [card('gruen', 'unter'), card('schellen', 'ass')];
    const res = calculateGameResult({
      declarer: 0,
      declaration: {
        gameType: 'schellen',
        hand: false,
        schneiderAnnounced: false,
        schwarzAnnounced: false,
        ouvert: false,
      },
      bidValue: 20,
      declarerAllCards: cards,
      declarerPoints: 70,
      declarerTricks: 6,
      endReason: 'normal',
    });
    expect(res.won).toBe(false);
    expect(res.overbid).toBe(true);
    expect(res.finalScore).toBe(-54);
  });

  it('rechnet Null und Null Ouvert Hand korrekt ab', () => {
    const resWin = calculateGameResult({
      declarer: 0,
      declaration: {
        gameType: 'null',
        hand: true,
        schneiderAnnounced: false,
        schwarzAnnounced: false,
        ouvert: true,
      },
      bidValue: 48,
      declarerAllCards: [],
      declarerPoints: 0,
      declarerTricks: 0,
      endReason: 'normal',
    });
    expect(resWin.won).toBe(true);
    expect(resWin.finalScore).toBe(59);

    const resLoss = calculateGameResult({
      declarer: 0,
      declaration: {
        gameType: 'null',
        hand: false,
        schneiderAnnounced: false,
        schwarzAnnounced: false,
        ouvert: false,
      },
      bidValue: 23,
      declarerAllCards: [],
      declarerPoints: 10,
      declarerTricks: 1,
      endReason: 'normal',
    });
    expect(resLoss.won).toBe(false);
    expect(resLoss.finalScore).toBe(-46);
  });
});
