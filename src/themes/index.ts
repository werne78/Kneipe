import { frenchClassicTheme } from './french-classic/FrenchClassicDeck';
import { germanModernTheme } from './german-modern/GermanModernDeck';
import type { CardTheme } from './types';

export type CardThemeId = 'german-classic' | 'french-classic';

export const CARD_THEMES: Record<CardThemeId, CardTheme> = {
  'german-classic': germanModernTheme,
  'french-classic': frenchClassicTheme,
};

export const CARD_THEME_LIST: readonly { id: CardThemeId; theme: CardTheme }[] = [
  { id: 'german-classic', theme: germanModernTheme },
  { id: 'french-classic', theme: frenchClassicTheme },
];
