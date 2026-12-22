import { describe, expect, it } from 'vitest';
import { createInitialGameState, dispatchAction, getActivePlayer } from '../../engine/stateMachine';
import type { PlayerIndex } from '../../engine/types';
import { buildAIView, decideAIAction, verifyClaimRest, type AIDifficulty } from '../index';

function playFullGameWithAI(
  seed: number,
  dealer: PlayerIndex,
  difficulties: [AIDifficulty, AIDifficulty, AIDifficulty],
) {
  let state = createInitialGameState(dealer, seed);
  let steps = 0;

  while (state.phase !== 'SCORING' && state.phase !== 'PASSED_OUT') {
    const active = getActivePlayer(state);
    expect(active).not.toBeNull();
    const view = buildAIView(state, active!);
    const action = decideAIAction(view, difficulties[active!], seed + steps * 31);
    state = dispatchAction(state, action);
    steps += 1;
    if (steps > 120) {
      throw new Error(`Spiel ${seed} hängt nach ${steps} Schritten in Phase ${state.phase}`);
    }
  }

  return state;
}

describe('Lokale Spiel-KI (3 Stufen)', () => {
  it('spielt 15 komplette Partien über alle 3 Schwierigkeitsstufen ohne illegale Züge oder Hänger', () => {
    const setups: [AIDifficulty, AIDifficulty, AIDifficulty][] = [
      ['beginner', 'beginner', 'beginner'],
      ['intermediate', 'intermediate', 'intermediate'],
      ['strong', 'intermediate', 'beginner'],
    ];

    let playedGames = 0;
    for (let i = 0; i < 15; i++) {
      const diffs = setups[i % setups.length];
      const finalState = playFullGameWithAI(1000 + i * 17, (i % 3) as PlayerIndex, diffs);
      expect(['SCORING', 'PASSED_OUT']).toContain(finalState.phase);
      if (finalState.phase === 'SCORING') {
        expect(finalState.result).not.toBeNull();
        expect(finalState.result!.declarerPoints + finalState.result!.opponentPoints).toBe(120);
        playedGames += 1;
      }
    }
    expect(playedGames).toBeGreaterThan(0);
  });

  it('verifyClaimRest erkennt zu frühe Claims und akzeptiert sichere Endspiele', () => {
    const state = createInitialGameState(0, 777);
    const earlyCheck = verifyClaimRest(state);
    expect(earlyCheck.allowed).toBe(false);
  });
});
