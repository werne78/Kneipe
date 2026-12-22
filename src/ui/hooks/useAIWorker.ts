import { useCallback, useEffect, useRef } from 'react';
import { decideAIAction, type AIDifficulty, type AIView } from '../../ai';
import type { AIWorkerRequest, AIWorkerResponse } from '../../ai/worker';
import type { GameAction } from '../../engine/types';

interface PendingRequest {
  resolve: (action: GameAction) => void;
  view: AIView;
  difficulty: AIDifficulty;
  seed: number;
}

export function useAIWorker() {
  const workerRef = useRef<Worker | null>(null);
  const nextIdRef = useRef(1);
  const pendingRef = useRef<Map<number, PendingRequest>>(new Map());

  useEffect(() => {
    try {
      const worker = new Worker(new URL('../../ai/worker.ts', import.meta.url), {
        type: 'module',
      });
      worker.onmessage = (event: MessageEvent<AIWorkerResponse>) => {
        const { requestId, action } = event.data;
        const entry = pendingRef.current.get(requestId);
        if (entry) {
          pendingRef.current.delete(requestId);
          entry.resolve(action);
        }
      };
      worker.onerror = () => {
        workerRef.current = null;
        for (const [id, entry] of pendingRef.current.entries()) {
          pendingRef.current.delete(id);
          entry.resolve(decideAIAction(entry.view, entry.difficulty, entry.seed));
        }
      };
      workerRef.current = worker;
      return () => {
        worker.terminate();
        workerRef.current = null;
        pendingRef.current.clear();
      };
    } catch {
      workerRef.current = null;
      return undefined;
    }
  }, []);

  const requestAction = useCallback(
    (view: AIView, difficulty: AIDifficulty, seed: number): Promise<GameAction> => {
      const worker = workerRef.current;
      if (!worker) {
        return Promise.resolve(decideAIAction(view, difficulty, seed));
      }

      return new Promise<GameAction>((resolve) => {
        const requestId = nextIdRef.current++;
        pendingRef.current.set(requestId, { resolve, view, difficulty, seed });
        const payload: AIWorkerRequest = { requestId, view, difficulty, seed };
        worker.postMessage(payload);
      });
    },
    [],
  );

  return { requestAction };
}
