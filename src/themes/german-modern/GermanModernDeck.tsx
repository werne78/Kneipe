import { RANK_SHORT, SUIT_NAMES } from '../../engine/deck';
import type { Card, Rank, Suit } from '../../engine/types';
import type { CardTheme } from '../types';

export const SUIT_COLORS: Record<Suit, { primary: string; secondary: string; badgeBg: string }> = {
  eichel: { primary: '#5c3818', secondary: '#8c5a2b', badgeBg: '#f3e8d8' },
  gruen: { primary: '#166534', secondary: '#22c55e', badgeBg: '#dcfce7' },
  herz: { primary: '#b91c1c', secondary: '#ef4444', badgeBg: '#fee2e2' },
  schellen: { primary: '#b45309', secondary: '#f59e0b', badgeBg: '#fef3c7' },
};

export function GermanSuitSvg({ suit, className = 'w-5 h-5' }: { suit: Suit; className?: string }) {
  switch (suit) {
    case 'eichel':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path d="M30 6 h4 l-1 8 h-2 z" fill="#3b220d" />
          <path
            d="M14 26 C14 15 22 11 32 11 C42 11 50 15 50 26 C42 29 22 29 14 26 Z"
            fill="#3b220d"
          />
          <path
            d="M19 20 L25 25 M27 15 L33 25 M37 15 L43 25"
            stroke="#784c24"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M17 27 C17 42 24 52 32 57 C40 52 47 42 47 27 Z"
            fill="#7c4a1e"
            stroke="#3b220d"
            strokeWidth="2"
          />
          <ellipse cx="26" cy="37" rx="3.5" ry="7.5" fill="#b47b44" opacity="0.55" />
        </svg>
      );

    case 'gruen':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path
            d="M32 6 C46 16 54 28 50 41 C47 49 40 52 34 50 L34 58 L30 58 L30 50 C24 52 17 49 14 41 C10 28 18 16 32 6 Z"
            fill="#15803d"
            stroke="#0f5129"
            strokeWidth="2"
          />
          <path
            d="M32 14 L32 49 M32 25 L23 32 M32 25 L41 32 M32 36 L22 41 M32 36 L42 41"
            stroke="#86efac"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'herz':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path
            d="M32 56 C14 43 8 33 8 22 C8 13 15 8 23 8 C27.5 8 30.5 10.5 32 13.5 C33.5 10.5 36.5 8 41 8 C49 8 56 13 56 22 C56 33 50 43 32 56 Z"
            fill="#dc2626"
            stroke="#881313"
            strokeWidth="2"
          />
          <ellipse cx="21" cy="20" rx="4" ry="6" transform="rotate(-20 21 20)" fill="#fca5a5" opacity="0.45" />
        </svg>
      );

    case 'schellen':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <circle cx="32" cy="10" r="5" fill="none" stroke="#92400e" strokeWidth="3.5" />
          <circle cx="32" cy="34" r="21" fill="#f59e0b" stroke="#92400e" strokeWidth="2.5" />
          <path d="M12 34 H52" stroke="#92400e" strokeWidth="3" />
          <circle cx="24" cy="43" r="3.5" fill="#78350f" />
          <circle cx="40" cy="43" r="3.5" fill="#78350f" />
          <path d="M24 43 H40" stroke="#78350f" strokeWidth="3" />
          <ellipse cx="25" cy="24" rx="5" ry="3.5" transform="rotate(-25 25 24)" fill="#fef3c7" opacity="0.7" />
        </svg>
      );
  }
}

function CourtBadge({ rank, suit }: { rank: Rank; suit: Suit }) {
  const color = SUIT_COLORS[suit];
  if (rank === 'koenig') {
    return (
      <div className="flex flex-col items-center justify-center">
        <svg viewBox="0 0 64 36" className="w-8 h-5 mb-0.5" aria-hidden="true">
          <path
            d="M8 30 L12 10 L24 20 L32 6 L40 20 L52 10 L56 30 Z"
            fill="#d97706"
            stroke="#78350f"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        </svg>
        <GermanSuitSvg suit={suit} className="w-8 h-8 sm:w-9 sm:h-9" />
      </div>
    );
  }

  if (rank === 'ober' || rank === 'unter') {
    return (
      <div className="flex flex-col items-center justify-center gap-0.5">
        <span
          className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full"
          style={{ backgroundColor: color.badgeBg, color: color.primary }}
        >
          {rank === 'ober' ? 'Ober' : 'Unter'}
        </span>
        <GermanSuitSvg suit={suit} className="w-8 h-8 sm:w-9 sm:h-9" />
      </div>
    );
  }

  if (rank === 'ass') {
    return (
      <div className="flex flex-col items-center justify-center">
        <GermanSuitSvg suit={suit} className="w-11 h-11 sm:w-12 sm:h-12 drop-shadow-sm" />
      </div>
    );
  }

  return <GermanSuitSvg suit={suit} className="w-8 h-8 sm:w-9 sm:h-9 opacity-90" />;
}

export const germanModernTheme: CardTheme = {
  id: 'german-modern',
  name: 'Deutsches Blatt (Modern)',
  description: 'Klares, kontrastreiches Deutsches Blatt als eigenes Open-Source-SVG-Deck.',
  license: 'MIT / CC0',
  renderSuitIcon: (suit, className) => <GermanSuitSvg suit={suit} className={className} />,
  renderCardFace: (card: Card) => {
    const color = SUIT_COLORS[card.suit];
    const short = RANK_SHORT[card.rank];
    const isUnter = card.rank === 'unter';

    return (
      <div
        className="relative w-full h-full rounded-xl bg-[#fbf8f1] select-none overflow-hidden flex flex-col justify-between p-1.5 sm:p-2"
        style={{
          border: isUnter ? `2px solid ${color.primary}` : '1.5px solid #d6cfc2',
        }}
        aria-label={`${SUIT_NAMES[card.suit]} ${card.rank}`}
      >
        <div className="flex flex-col items-center leading-none w-5 sm:w-6">
          <span
            className="font-extrabold text-sm sm:text-base tracking-tight"
            style={{ color: color.primary }}
          >
            {short}
          </span>
          <GermanSuitSvg suit={card.suit} className="w-3.5 h-3.5 sm:w-4 sm:h-4 mt-0.5" />
        </div>

        <div className="flex-1 flex items-center justify-center -my-2">
          <CourtBadge rank={card.rank} suit={card.suit} />
        </div>

        <div className="flex flex-col items-center leading-none w-5 sm:w-6 self-end rotate-180">
          <span
            className="font-extrabold text-sm sm:text-base tracking-tight"
            style={{ color: color.primary }}
          >
            {short}
          </span>
          <GermanSuitSvg suit={card.suit} className="w-3.5 h-3.5 sm:w-4 sm:h-4 mt-0.5" />
        </div>
      </div>
    );
  },
  renderCardBack: () => (
    <div className="w-full h-full rounded-xl bg-[#133827] border-2 border-[#d4af37]/80 p-1.5 flex items-center justify-center overflow-hidden">
      <div
        className="w-full h-full rounded-lg border border-[#d4af37]/50 flex items-center justify-center"
        style={{
          backgroundImage:
            'repeating-linear-gradient(45deg, rgba(212,175,55,0.14) 0, rgba(212,175,55,0.14) 4px, transparent 4px, transparent 10px), repeating-linear-gradient(-45deg, rgba(212,175,55,0.14) 0, rgba(212,175,55,0.14) 4px, transparent 4px, transparent 10px)',
        }}
      >
        <div className="w-6 h-6 rounded-full border border-[#d4af37]/70 bg-[#0d261b]/80 flex items-center justify-center text-[10px] font-bold text-[#d4af37]">
          K
        </div>
      </div>
    </div>
  ),
};
