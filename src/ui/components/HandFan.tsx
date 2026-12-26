import type { CSSProperties } from 'react';
import type { Card } from '../../engine/types';
import type { CardTheme } from '../../themes/types';
import { CardButton } from './CardButton';

export interface HandFanItem {
  readonly key: string;
  readonly card: Card;
  readonly testId?: string;
  readonly selected?: boolean;
  readonly dimmed?: boolean;
  readonly highlighted?: boolean;
  readonly playableState?: 'true' | 'false' | 'idle';
  readonly onClick?: () => void;
}

interface HandFanProps {
  items: readonly HandFanItem[];
  theme: CardTheme;
}

export function HandFan({ items, theme }: HandFanProps) {
  const n = items.length;
  const maxWidthPx = Math.max(140, 108 + Math.max(0, n - 1) * 52);
  const maxAngle = Math.min(24, Math.max(0, n - 1) * 2.6);
  const maxDropPx = Math.min(34, Math.max(0, n - 1) * 3.1);

  return (
    <div
      data-testid="player-hand"
      className="w-full mx-auto px-9 sm:px-14 pt-3 pb-1 select-none"
      style={{ maxWidth: `${maxWidthPx}px` }}
    >
      <div className="relative w-full h-30 sm:h-38">
        {items.map((item, idx) => {
          const t = n <= 1 ? 0 : (idx / (n - 1)) * 2 - 1;
          const leftPct = n <= 1 ? 50 : (idx / (n - 1)) * 100;
          const angle = t * maxAngle;
          const dropY = t * t * maxDropPx;
          const liftY = item.selected ? -22 : 0;

          const style: CSSProperties = {
            left: `${leftPct}%`,
            top: `${8 + dropY + liftY}px`,
            transform: `translateX(-50%) rotate(${angle.toFixed(1)}deg)`,
            transformOrigin: '50% 100%',
            zIndex: item.selected ? 40 : 10 + idx,
          };

          return (
            <div
              key={item.key}
              style={style}
              className="absolute transition-all duration-150 hover:z-40 hover:-translate-y-3"
            >
              <CardButton
                card={item.card}
                theme={theme}
                size="md"
                testId={item.testId}
                selected={item.selected}
                dimmed={item.dimmed}
                highlighted={item.highlighted}
                playableState={item.playableState}
                onClick={item.onClick}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
