import { RANK_SHORT, SUIT_NAMES } from '../../engine/deck';
import type { Card, Suit } from '../../engine/types';
import type { CardTheme } from '../types';

export const SUIT_COLORS: Record<Suit, { primary: string; accent: string; robe: string }> = {
  eichel: { primary: '#4a2c11', accent: '#8b5a2b', robe: '#7c2d12' },
  gruen: { primary: '#14532d', accent: '#16a34a', robe: '#166534' },
  herz: { primary: '#991b1b', accent: '#dc2626', robe: '#b91c1c' },
  schellen: { primary: '#9a3412', accent: '#eab308', robe: '#1d4ed8' },
};

export function GermanSuitSvg({
  suit,
  className = 'w-5 h-5',
}: {
  suit: Suit;
  className?: string;
}) {
  switch (suit) {
    case 'eichel':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path
            d="M32 13 C32 8 36 6 39 7"
            fill="none"
            stroke="#2f1a08"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path
            d="M17 27 C16 42 23 53 32 58 C41 53 48 42 47 27 Z"
            fill="#a16207"
            stroke="#2f1a08"
            strokeWidth="2.4"
          />
          <path
            d="M32 27 C39 27 45 27 47 27 C47 41 40 52 32 57 Z"
            fill="#854d0e"
            opacity="0.55"
          />
          <ellipse cx="25" cy="39" rx="3" ry="7.5" fill="#fde047" opacity="0.38" />
          <path
            d="M13 26 C13 15 21 11 32 11 C43 11 51 15 51 26 C43 30 21 30 13 26 Z"
            fill="#3f230b"
            stroke="#1f1105"
            strokeWidth="2"
          />
          <path
            d="M18 19 L25 27 M25 14 L34 28 M34 13 L43 27 M43 17 L48 24 M46 19 L39 27 M39 14 L30 28 M30 13 L21 27"
            stroke="#925b27"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'gruen':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path
            d="M32 5 C38 14 48 16 47 25 C53 27 54 36 47 41 C49 47 41 52 34 49 L34 59 L30 59 L30 49 C23 52 15 47 17 41 C10 36 11 27 17 25 C16 16 26 14 32 5 Z"
            fill="#15803d"
            stroke="#0b3d1e"
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          <path
            d="M32 6 C38 14 48 16 47 25 C53 27 54 36 47 41 C49 47 41 52 34 49 L32 48 Z"
            fill="#166534"
            opacity="0.55"
          />
          <path
            d="M32 12 L32 49 M32 23 L21 28 M32 23 L43 28 M32 34 L19 39 M32 34 L45 39"
            stroke="#bbf7d0"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'herz':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path
            d="M32 58 C14 44 7 33 7 22 C7 12.5 14.5 7 22.5 7 C27.2 7 30.5 9.8 32 13.5 C33.5 9.8 36.8 7 41.5 7 C49.5 7 57 12.5 57 22 C57 33 50 44 32 58 Z"
            fill="#dc2626"
            stroke="#7f1d1d"
            strokeWidth="2.4"
          />
          <path
            d="M32 13.5 C33.5 9.8 36.8 7 41.5 7 C49.5 7 57 12.5 57 22 C57 33 50 44 32 58 Z"
            fill="#b91c1c"
            opacity="0.45"
          />
          <ellipse
            cx="20"
            cy="20"
            rx="4.2"
            ry="6.5"
            transform="rotate(-22 20 20)"
            fill="#fecaca"
            opacity="0.5"
          />
        </svg>
      );

    case 'schellen':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <circle cx="32" cy="9.5" r="5" fill="#eab308" stroke="#78350f" strokeWidth="2.5" />
          <circle cx="32" cy="9.5" r="2" fill="#fbf5e6" />
          <path
            d="M11 34 A21 21 0 0 1 53 34 Z"
            fill="#facc15"
            stroke="#78350f"
            strokeWidth="2.4"
          />
          <path
            d="M11 34 A21 21 0 0 0 53 34 Z"
            fill="#dc2626"
            stroke="#78350f"
            strokeWidth="2.4"
          />
          <rect
            x="9.5"
            y="31.5"
            width="45"
            height="5"
            rx="2.5"
            fill="#f59e0b"
            stroke="#78350f"
            strokeWidth="2"
          />
          <circle cx="23.5" cy="44" r="3.4" fill="#451a03" />
          <circle cx="40.5" cy="44" r="3.4" fill="#451a03" />
          <path d="M23.5 44 H40.5" stroke="#451a03" strokeWidth="2.8" />
          <ellipse
            cx="24"
            cy="22"
            rx="5"
            ry="3"
            transform="rotate(-24 24 22)"
            fill="#fef9c3"
            opacity="0.75"
          />
        </svg>
      );
  }
}

const PIP_LAYOUTS: Record<'7' | '8' | '9' | '10', readonly [number, number, boolean][]> = {
  '7': [
    [28, 17, false],
    [72, 17, false],
    [50, 32, false],
    [28, 50, false],
    [72, 50, false],
    [28, 83, true],
    [72, 83, true],
  ],
  '8': [
    [28, 16, false],
    [72, 16, false],
    [50, 32, false],
    [28, 50, false],
    [72, 50, false],
    [50, 68, true],
    [28, 84, true],
    [72, 84, true],
  ],
  '9': [
    [28, 15, false],
    [72, 15, false],
    [28, 38, false],
    [72, 38, false],
    [50, 50, false],
    [28, 62, true],
    [72, 62, true],
    [28, 85, true],
    [72, 85, true],
  ],
  '10': [
    [28, 14, false],
    [72, 14, false],
    [50, 26, false],
    [28, 38, false],
    [72, 38, false],
    [28, 62, true],
    [72, 62, true],
    [50, 74, true],
    [28, 86, true],
    [72, 86, true],
  ],
};

function PipCenter({ rank, suit }: { rank: '7' | '8' | '9' | '10'; suit: Suit }) {
  const pips = PIP_LAYOUTS[rank];
  return (
    <div className="relative w-full h-full">
      {pips.map(([x, y, flipped], idx) => (
        <div
          key={idx}
          className="absolute -translate-x-1/2 -translate-y-1/2"
          style={{
            left: `${x}%`,
            top: `${y}%`,
            transform: `translate(-50%, -50%) ${flipped ? 'rotate(180deg)' : ''}`,
          }}
        >
          <GermanSuitSvg suit={suit} className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        </div>
      ))}
    </div>
  );
}

function DausCenter({ suit }: { suit: Suit }) {
  const colors = SUIT_COLORS[suit];
  return (
    <div className="relative w-full h-full flex flex-col items-center justify-between py-1.5">
      <GermanSuitSvg suit={suit} className="w-7 h-7 sm:w-8 sm:h-8 drop-shadow-xs" />
      <svg viewBox="0 0 80 28" className="w-11 sm:w-14 h-4 opacity-85" aria-hidden="true">
        <path
          d="M6 14 Q22 2 40 14 Q58 26 74 14 Q58 2 40 14 Q22 26 6 14 Z"
          fill={colors.accent}
          opacity="0.22"
          stroke={colors.primary}
          strokeWidth="1.5"
        />
        <circle cx="40" cy="14" r="4" fill={colors.primary} />
        <circle cx="40" cy="14" r="1.8" fill="#fde68a" />
      </svg>
      <div className="rotate-180">
        <GermanSuitSvg suit={suit} className="w-7 h-7 sm:w-8 sm:h-8 drop-shadow-xs" />
      </div>
    </div>
  );
}

function CourtHalf({ rank, suit }: { rank: 'koenig' | 'ober' | 'unter'; suit: Suit }) {
  const colors = SUIT_COLORS[suit];

  return (
    <svg viewBox="0 0 80 62" className="w-full h-1/2 overflow-visible" aria-hidden="true">
      <rect x="2" y="2" width="76" height="58" rx="4" fill="#f6ecd4" />
      <path
        d="M12 60 C14 40 24 34 40 34 C56 34 66 40 68 60 Z"
        fill={colors.robe}
        stroke="#2c1810"
        strokeWidth="2"
      />
      <path d="M26 36 L40 54 L54 36" fill="none" stroke="#eab308" strokeWidth="3.5" />
      <path d="M32 35 L40 44 L48 35" fill="#fef3c7" stroke="#2c1810" strokeWidth="1.5" />

      <circle cx="40" cy="24" r="9.5" fill="#fbd7b2" stroke="#2c1810" strokeWidth="1.8" />
      {rank === 'koenig' && (
        <path d="M33 27 Q40 35 47 27" fill="#573923" stroke="#2c1810" strokeWidth="1.2" />
      )}
      <circle cx="37" cy="23" r="1.1" fill="#2c1810" />
      <circle cx="43" cy="23" r="1.1" fill="#2c1810" />

      {rank === 'koenig' && (
        <path
          d="M28 17 L30 7 L36 13 L40 5 L44 13 L50 7 L52 17 Z"
          fill="#facc15"
          stroke="#78350f"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      )}
      {rank === 'ober' && (
        <>
          <path
            d="M27 17 C29 9 51 9 53 17 Z"
            fill={colors.primary}
            stroke="#2c1810"
            strokeWidth="1.7"
          />
          <path
            d="M47 12 C54 6 60 8 58 15"
            fill="none"
            stroke="#eab308"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </>
      )}
      {rank === 'unter' && (
        <>
          <path
            d="M29 17 C31 11 49 11 51 17 Z"
            fill="#334155"
            stroke="#0f172a"
            strokeWidth="1.7"
          />
          <path d="M62 12 L62 58" stroke="#78350f" strokeWidth="2.4" strokeLinecap="round" />
          <path
            d="M62 14 L70 20 L62 26 Z"
            fill="#94a3b8"
            stroke="#334155"
            strokeWidth="1.4"
          />
        </>
      )}

      {rank === 'koenig' && (
        <>
          <path d="M18 16 L22 56" stroke="#b45309" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="18" cy="14" r="3.5" fill="#facc15" stroke="#78350f" strokeWidth="1.4" />
        </>
      )}
    </svg>
  );
}

function CourtCenter({ rank, suit }: { rank: 'koenig' | 'ober' | 'unter'; suit: Suit }) {
  const suitTopClass =
    rank === 'ober'
      ? 'top-1 right-1'
      : rank === 'unter'
        ? 'top-[33%] left-1'
        : 'top-1 right-1';

  const suitBottomClass =
    rank === 'ober'
      ? 'bottom-1 left-1'
      : rank === 'unter'
        ? 'bottom-[33%] right-1'
        : 'bottom-1 left-1';

  return (
    <div className="relative w-full h-full flex flex-col justify-between overflow-hidden rounded-md border border-[#b89f6d]/70">
      <CourtHalf rank={rank} suit={suit} />
      <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-[1.5px] bg-[#9c7f47]/70 z-10" />
      <div className="w-full h-1/2 rotate-180">
        <CourtHalf rank={rank} suit={suit} />
      </div>

      <div className={`absolute ${suitTopClass} z-20 drop-shadow-xs`}>
        <GermanSuitSvg suit={suit} className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
      </div>
      <div className={`absolute ${suitBottomClass} z-20 rotate-180 drop-shadow-xs`}>
        <GermanSuitSvg suit={suit} className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
      </div>
    </div>
  );
}

export const germanModernTheme: CardTheme = {
  id: 'german-classic',
  name: 'Deutsches Blatt (Altenburger Stil)',
  description:
    'Traditionelles Deutsches Blatt mit klassischen Pip-Layouts, Daus und Doppelbild-Figuren (MIT/CC0).',
  license: 'MIT / CC0',
  renderSuitIcon: (suit, className) => <GermanSuitSvg suit={suit} className={className} />,
  renderCardFace: (card: Card) => {
    const color = SUIT_COLORS[card.suit];
    const short = RANK_SHORT[card.rank];
    const isUnter = card.rank === 'unter';

    return (
      <div
        className="relative w-full h-full rounded-xl bg-[#fbf5e6] select-none overflow-hidden p-1 sm:p-1.5"
        style={{
          border: isUnter ? `2px solid ${color.primary}` : '1.5px solid #bfa97a',
        }}
        aria-label={`${SUIT_NAMES[card.suit]} ${card.rank}`}
      >
        <div className="relative w-full h-full rounded-lg border border-[#d6c298] bg-[#fdf9ef] flex items-center justify-center px-2.5 py-1.5 sm:px-3 sm:py-2">
          <div className="absolute top-0.5 left-0.5 flex flex-col items-center leading-none z-30 bg-[#fdf9ef]/85 rounded px-0.5">
            <span
              className="font-serif font-black text-[11px] sm:text-xs tracking-tight"
              style={{ color: color.primary }}
            >
              {short}
            </span>
            <GermanSuitSvg suit={card.suit} className="w-2.5 h-2.5 sm:w-3 sm:h-3 mt-0.5" />
          </div>

          <div className="w-full h-full">
            {card.rank === 'ass' ? (
              <DausCenter suit={card.suit} />
            ) : card.rank === 'koenig' || card.rank === 'ober' || card.rank === 'unter' ? (
              <CourtCenter rank={card.rank} suit={card.suit} />
            ) : (
              <PipCenter rank={card.rank} suit={card.suit} />
            )}
          </div>

          <div className="absolute bottom-0.5 right-0.5 flex flex-col items-center leading-none rotate-180 z-30 bg-[#fdf9ef]/85 rounded px-0.5">
            <span
              className="font-serif font-black text-[11px] sm:text-xs tracking-tight"
              style={{ color: color.primary }}
            >
              {short}
            </span>
            <GermanSuitSvg suit={card.suit} className="w-2.5 h-2.5 sm:w-3 sm:h-3 mt-0.5" />
          </div>
        </div>
      </div>
    );
  },
  renderCardBack: () => (
    <div className="w-full h-full rounded-xl bg-[#133827] border-2 border-[#d4af37]/85 p-1 flex items-center justify-center overflow-hidden">
      <div
        className="w-full h-full rounded-lg border border-[#d4af37]/60 flex items-center justify-center"
        style={{
          backgroundImage:
            'repeating-linear-gradient(45deg, rgba(212,175,55,0.16) 0, rgba(212,175,55,0.16) 3px, transparent 3px, transparent 9px), repeating-linear-gradient(-45deg, rgba(212,175,55,0.16) 0, rgba(212,175,55,0.16) 3px, transparent 3px, transparent 9px)',
        }}
      >
        <div className="w-6 h-6 rounded-full border border-[#d4af37]/80 bg-[#0d261b]/85 flex items-center justify-center font-serif text-[10px] font-bold text-[#e5c453]">
          K
        </div>
      </div>
    </div>
  ),
};
