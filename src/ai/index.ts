import type { GameAction } from '../engine/types';
import { decideBeginnerAction } from './beginner';
import { decideIntermediateAction } from './intermediate';
import { decideStrongAction } from './strong/pimc';
import type { AIDifficulty, AIView } from './types';

export function decideAIAction(
  view: AIView,
  difficulty: AIDifficulty,
  seed: number = Date.now(),
): GameAction {
  switch (difficulty) {
    case 'beginner':
      return decideBeginnerAction(view, seed);
    case 'intermediate':
      return decideIntermediateAction(view);
    case 'strong':
      return decideStrongAction(view, seed);
  }
}

export * from './types';
export { verifyClaimRest } from './strong/endgameSolver';
