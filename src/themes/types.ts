import type { ReactNode } from 'react';
import type { Card, Suit } from '../engine/types';

export interface CardTheme {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly license: string;
  renderSuitIcon: (suit: Suit, className?: string) => ReactNode;
  renderCardFace: (card: Card) => ReactNode;
  renderCardBack: () => ReactNode;
}
