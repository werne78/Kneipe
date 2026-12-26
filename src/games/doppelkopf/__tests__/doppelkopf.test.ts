import { describe, expect, it } from 'vitest';
import { CARD_POINTS } from '../../../engine/deck';
import type { FourPlayerIndex } from '../../schafkopf/types';
import { decideDokoAIAction } from '../ai';
import { createInitialDokoState, dispatchDokoAction, getActiveDokoPlayer } from '../engine';
import { createDokoDeck, determineDokoTrickWinner, isDokoTrump } from '../rules';

describe('Doppelkopf Engine & KI', () => {
  it('hat 48 Karten mit exakt 240 Augen und 26 Trümpfen', () => {
    const deck = createDokoDeck();
    expect(deck).toHaveLength(48);
    const totalPoints = deck.reduce((sum, c) => sum + CARD_POINTS[c.rank], 0);
    expect(totalPoints).toBe(240);
    expect(deck.filter(isDokoTrump)).toHaveLength(26);
  });

  it('wertet bei zwei identischen Karten die zuerst gelegte als Gewinner', () => {
    const winner = determineDokoTrickWinner([
      { player: 1, card: { id: 'herz-10-1', suit: 'herz', rank: '10', copy: 1 } },
      { player: 2, card: { id: 'herz-10-2', suit: 'herz', rank: '10', copy: 2 } },
      { player: 3, card: { id: 'eichel-ober-1', suit: 'eichel', rank: 'ober', copy: 1 } },
      { player: 0, card: { id: 'schellen-9-1', suit: 'schellen', rank: '9', copy: 1 } },
    ]);
    expect(winner).toBe(1);
  });

  it('spielt 10 komplette 4-Spieler-Doppelkopf-Partien sauber zu Ende', () => {
    for (let i = 0; i < 10; i++) {
      let state = createInitialDokoState((i % 4) as FourPlayerIndex, 700 + i * 37);
      let steps = 0;
      while (state.phase !== 'SCORING') {
        const active = getActiveDokoPlayer(state)!;
        const action = decideDokoAIAction(state, active, 'intermediate', 100 + steps);
        state = dispatchDokoAction(state, action);
        steps++;
        if (steps > 80) throw new Error('Doppelkopf-Endlosschleife');
      }
      expect(state.result).not.toBeNull();
      expect(state.result!.rePoints + state.result!.kontraPoints).toBe(240);
      expect(state.result!.deltas.reduce((a, b) => a + b, 0)).toBe(0);
    }
  });
});
