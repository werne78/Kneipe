import type { Card } from '../../engine/types';
import { cardLabel } from '../../engine/deck';
import type { CardTheme } from '../../themes/types';

interface CardButtonProps {
  card: Card;
  theme: CardTheme;
  selected?: boolean;
  dimmed?: boolean;
  highlighted?: boolean;
  playableState?: 'true' | 'false' | 'idle';
  size?: 'sm' | 'md' | 'lg';
  onClick?: () => void;
  testId?: string;
}

const SIZE_CLASSES = {
  sm: 'w-14 h-21 sm:w-16 sm:h-24',
  md: 'w-18 h-27 sm:w-22 sm:h-33',
  lg: 'w-20 h-30 sm:w-24 sm:h-36',
};

export function CardButton({
  card,
  theme,
  selected = false,
  dimmed = false,
  highlighted = false,
  playableState = 'idle',
  size = 'md',
  onClick,
  testId,
}: CardButtonProps) {
  return (
    <button
      type="button"
      data-testid={testId ?? `card-${card.id}`}
      data-card-id={card.id}
      data-playable={playableState}
      aria-label={cardLabel(card)}
      onClick={onClick}
      className={[
        SIZE_CLASSES[size],
        'relative rounded-xl transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 shrink-0',
        onClick ? 'cursor-pointer active:scale-95' : 'cursor-default',
        selected
          ? '-translate-y-4 ring-3 ring-amber-400 shadow-xl shadow-black/50 z-20'
          : 'shadow-md shadow-black/40 hover:-translate-y-2',
        highlighted && !selected ? 'ring-2 ring-emerald-400/80' : '',
        dimmed ? 'opacity-55 saturate-50' : '',
      ].join(' ')}
    >
      {theme.renderCardFace(card)}
    </button>
  );
}
