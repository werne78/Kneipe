import { describe, expect, it } from 'vitest';
import { decideSchafkopfAIAction } from '../ai';
import {
  createInitialSchafkopfState,
  dispatchSchafkopfAction,
  getActiveSchafkopfPlayer,
} from '../engine';
import { isSchafkopfTrump } from '../rules';
import type { FourPlayerIndex } from '../types';

describe('Schafkopf Engine & KI', () => {
  it('erkennt 14 Trümpfe im Sauspiel (4 Ober, 4 Unter, Herz) und 4 im Wenz', () => {
    const state = createInitialSchafkopfState(0, 42);
    const all32 = [...state.hands[0], ...state.hands[1], ...state.hands[2], ...state.hands[3]];
    expect(all32).toHaveLength(32);

    const sauspielTrumps = all32.filter((c) => isSchafkopfTrump(c, 'sauspiel'));
    const wenzTrumps = all32.filter((c) => isSchafkopfTrump(c, 'wenz'));
    expect(sauspielTrumps).toHaveLength(14);
    expect(wenzTrumps).toHaveLength(4);
  });

  it('spielt 12 komplette 4-Spieler-Schafkopf-Partien sauber zu Ende', () => {
    let completed = 0;
    for (let i = 0; i < 12; i++) {
      let state = createInitialSchafkopfState((i % 4) as FourPlayerIndex, 500 + i * 29);
      let steps = 0;
      while (state.phase !== 'SCORING' && state.phase !== 'PASSED_OUT') {
        const active = getActiveSchafkopfPlayer(state)!;
        const action = decideSchafkopfAIAction(state, active, 'intermediate', 900 + steps);
        state = dispatchSchafkopfAction(state, action);
        steps++;
        if (steps > 60) throw new Error('Schafkopf-Endlosschleife');
      }
      if (state.phase === 'SCORING' && state.result) {
        expect(state.result.declarerPoints + state.result.opponentPoints).toBe(120);
        const sumDeltas = state.result.deltas.reduce((a, b) => a + b, 0);
        expect(sumDeltas).toBe(0);
        completed++;
      }
    }
    expect(completed).toBeGreaterThan(0);
  });
});
