import type { GameAction } from '../engine/types';
import { decideAIAction } from './index';
import type { AIDifficulty, AIView } from './types';

export interface AIWorkerRequest {
  readonly requestId: number;
  readonly view: AIView;
  readonly difficulty: AIDifficulty;
  readonly seed: number;
}

export interface AIWorkerResponse {
  readonly requestId: number;
  readonly action: GameAction;
}

self.onmessage = (event: MessageEvent<AIWorkerRequest>) => {
  const { requestId, view, difficulty, seed } = event.data;
  const action = decideAIAction(view, difficulty, seed);
  const response: AIWorkerResponse = { requestId, action };
  self.postMessage(response);
};
