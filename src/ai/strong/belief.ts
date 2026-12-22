import { createDeck, mulberry32 } from '../../engine/deck';
import { getEffectiveSuit, type EffectiveSuit } from '../../engine/rules';
import type { Card, GameType, PlayerIndex } from '../../engine/types';
import type { AIView } from '../types';

export interface SampledWorld {
  readonly hands: [Card[], Card[], Card[]];
  readonly skat: Card[];
}

export function inferPlayerVoids(
  view: AIView,
  gameType: GameType,
): Record<PlayerIndex, Set<EffectiveSuit>> {
  const voids: Record<PlayerIndex, Set<EffectiveSuit>> = {
    0: new Set(),
    1: new Set(),
    2: new Set(),
  };

  const allTricks = view.currentTrick
    ? [...view.completedTricks, view.currentTrick]
    : [...view.completedTricks];

  for (const trick of allTricks) {
    if (trick.plays.length < 2) continue;
    const ledEff = getEffectiveSuit(trick.plays[0].card, gameType);
    for (let i = 1; i < trick.plays.length; i++) {
      const play = trick.plays[i];
      if (getEffectiveSuit(play.card, gameType) !== ledEff) {
        voids[play.player].add(ledEff);
      }
    }
  }

  return voids;
}

export function sampleConsistentWorld(
  view: AIView,
  seed: number,
): SampledWorld {
  const gameType = view.declaration!.gameType;
  const rand = mulberry32(seed);
  const voids = inferPlayerVoids(view, gameType);

  const knownIds = new Set<string>();
  for (const c of view.hand) knownIds.add(c.id);
  if (view.ownSkat) {
    for (const c of view.ownSkat) knownIds.add(c.id);
  }
  if (view.ouvertHand) {
    for (const c of view.ouvertHand) knownIds.add(c.id);
  }
  for (const t of view.completedTricks) {
    for (const p of t.plays) knownIds.add(p.card.id);
  }
  if (view.currentTrick) {
    for (const p of view.currentTrick.plays) knownIds.add(p.card.id);
  }

  const unknown = createDeck().filter((c) => !knownIds.has(c.id));

  const otherPlayers = ([0, 1, 2] as PlayerIndex[]).filter(
    (p) => p !== view.player && !(view.ouvertHand && p === view.declarer),
  );

  for (let attempt = 0; attempt < 25; attempt++) {
    const pool = [...unknown];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    const hands: [Card[], Card[], Card[]] = [[], [], []];
    hands[view.player] = [...view.hand];
    if (view.ouvertHand && view.declarer !== null) {
      hands[view.declarer] = [...view.ouvertHand];
    }

    let cursor = 0;
    let valid = true;

    for (const p of otherPlayers) {
      const needed = view.handSizes[p];
      const slice = pool.slice(cursor, cursor + needed);
      cursor += needed;
      for (const c of slice) {
        if (voids[p].has(getEffectiveSuit(c, gameType))) {
          valid = false;
          break;
        }
      }
      if (!valid) break;
      hands[p] = slice;
    }

    if (valid) {
      const skat = view.ownSkat ? [...view.ownSkat] : pool.slice(cursor, cursor + 2);
      return { hands, skat };
    }
  }

  const hands: [Card[], Card[], Card[]] = [[], [], []];
  hands[view.player] = [...view.hand];
  if (view.ouvertHand && view.declarer !== null) {
    hands[view.declarer] = [...view.ouvertHand];
  }
  let cursor = 0;
  for (const p of otherPlayers) {
    const needed = view.handSizes[p];
    hands[p] = unknown.slice(cursor, cursor + needed);
    cursor += needed;
  }
  const skat = view.ownSkat ? [...view.ownSkat] : unknown.slice(cursor, cursor + 2);
  return { hands, skat };
}
