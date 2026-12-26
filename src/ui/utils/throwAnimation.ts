import type { CSSProperties } from 'react';

function stableJitter(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1000) / 500 - 1;
}

export function getThrowStyle(
  player: number,
  playerCount: 3 | 4,
  cardId: string,
  trickIndex: number,
  playOrder: number,
): CSSProperties {
  const jX = stableJitter(`${cardId}-${trickIndex}-x`);
  const jY = stableJitter(`${cardId}-${trickIndex}-y`);
  const jR = stableJitter(`${cardId}-${trickIndex}-r`);

  let fromX = 0;
  let fromY = 170;
  let fromRot = jR * 22;
  let toX = jX * 14;
  let toY = 22 + jY * 9;
  let toRot = jR * 9;

  if (playerCount === 3) {
    if (player === 1) {
      fromX = -210;
      fromY = -130;
      fromRot = -30 + jR * 14;
      toX = -38 + jX * 12;
      toY = -14 + jY * 10;
      toRot = -9 + jR * 8;
    } else if (player === 2) {
      fromX = 210;
      fromY = -130;
      fromRot = 30 + jR * 14;
      toX = 38 + jX * 12;
      toY = -14 + jY * 10;
      toRot = 9 + jR * 8;
    }
  } else {
    if (player === 1) {
      fromX = -220;
      fromY = -10;
      fromRot = -28 + jR * 14;
      toX = -46 + jX * 10;
      toY = jY * 10;
      toRot = -11 + jR * 7;
    } else if (player === 2) {
      fromX = 0;
      fromY = -170;
      fromRot = 180 + jR * 18;
      toX = jX * 12;
      toY = -26 + jY * 8;
      toRot = jR * 9;
    } else if (player === 3) {
      fromX = 220;
      fromY = -10;
      fromRot = 28 + jR * 14;
      toX = 46 + jX * 10;
      toY = jY * 10;
      toRot = 11 + jR * 7;
    }
  }

  return {
    '--from-x': `${fromX}px`,
    '--from-y': `${fromY}px`,
    '--from-rot': `${fromRot.toFixed(1)}deg`,
    '--to-x': `${toX.toFixed(1)}px`,
    '--to-y': `${toY.toFixed(1)}px`,
    '--to-rot': `${toRot.toFixed(1)}deg`,
    zIndex: 10 + playOrder * 5,
  } as CSSProperties;
}
