import { bySymbol, Cover } from 'skaat-deck';
import type { Card, Rank, Suit } from '../../engine/types';
import type { CardTheme } from '../types';

const SUIT_TO_SYMBOL: Record<Suit, string> = {
  eichel: '♣',
  gruen: '♠',
  herz: '♥',
  schellen: '♦',
};

const RANK_TO_SYMBOL: Record<Rank, string> = {
  ass: 'A',
  '10': '10',
  koenig: 'K',
  ober: 'Q',
  unter: 'J',
  '9': '9',
  '8': '8',
  '7': '7',
};

const FRENCH_SUIT_NAMES: Record<Suit, string> = {
  eichel: 'Kreuz',
  gruen: 'Pik',
  herz: 'Herz',
  schellen: 'Karo',
};

const FRENCH_RANK_NAMES: Record<Rank, string> = {
  ass: 'Ass',
  '10': '10',
  koenig: 'König',
  ober: 'Dame',
  unter: 'Bube',
  '9': '9',
  '8': '8',
  '7': '7',
};

const cardDataUriCache = new Map<string, string>();
const coverDataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(Cover)}`;

function getCardDataUri(card: Card): string {
  const key = `${SUIT_TO_SYMBOL[card.suit]}${RANK_TO_SYMBOL[card.rank]}`;
  let uri = cardDataUriCache.get(key);
  if (!uri) {
    const svg = bySymbol[key] ?? Cover;
    uri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    cardDataUriCache.set(key, uri);
  }
  return uri;
}

function FrenchSuitSvg({ suit, className = 'w-5 h-5' }: { suit: Suit; className?: string }) {
  switch (suit) {
    case 'eichel':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <circle cx="32" cy="20" r="11" fill="#1c1917" />
          <circle cx="19" cy="35" r="11" fill="#1c1917" />
          <circle cx="45" cy="35" r="11" fill="#1c1917" />
          <path d="M32 30 L24 56 H40 Z" fill="#1c1917" />
        </svg>
      );
    case 'gruen':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path
            d="M32 6 C18 22 10 30 10 40 C10 48 16 52 23 52 C27 52 30 50 32 47 C34 50 37 52 41 52 C48 52 54 48 54 40 C54 30 46 22 32 6 Z"
            fill="#1c1917"
          />
          <path d="M32 44 L25 58 H39 Z" fill="#1c1917" />
        </svg>
      );
    case 'herz':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path
            d="M32 56 C14 43 8 33 8 22 C8 13 15 8 23 8 C27.5 8 30.5 10.5 32 13.5 C33.5 10.5 36.5 8 41 8 C49 8 56 13 56 22 C56 33 50 43 32 56 Z"
            fill="#dc2626"
          />
        </svg>
      );
    case 'schellen':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path d="M32 6 L54 32 L32 58 L10 32 Z" fill="#dc2626" />
        </svg>
      );
  }
}

export const frenchClassicTheme: CardTheme = {
  id: 'french-classic',
  name: 'Französisches Blatt',
  description: 'Klassisches Französisches Skatblatt (Kreuz, Pik, Herz, Karo) aus nikku/skaat-deck.',
  license: 'MIT / Public Domain',
  renderSuitIcon: (suit, className) => <FrenchSuitSvg suit={suit} className={className} />,
  renderCardFace: (card: Card) => (
    <div className="w-full h-full rounded-xl bg-white overflow-hidden select-none border border-stone-300">
      <img
        src={getCardDataUri(card)}
        alt={`${FRENCH_SUIT_NAMES[card.suit]} ${FRENCH_RANK_NAMES[card.rank]}`}
        draggable={false}
        className="w-full h-full object-fill block pointer-events-none"
      />
    </div>
  ),
  renderCardBack: () => (
    <div className="w-full h-full rounded-xl bg-white overflow-hidden select-none border border-stone-300">
      <img
        src={coverDataUri}
        alt="Kartenrückseite"
        draggable={false}
        className="w-full h-full object-fill block pointer-events-none"
      />
    </div>
  ),
};
