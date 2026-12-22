import { cardLabel } from '../../engine/deck';
import type { Card, GameResult } from '../../engine/types';
import { buildScoringBreakdown } from '../../explain/scoringBreakdown';
import type { CardTheme } from '../../themes/types';

interface ScoringModalProps {
  result: GameResult | null;
  passedOut: boolean;
  skat: readonly Card[];
  playerNames: readonly [string, string, string];
  theme: CardTheme;
  onNextRound: () => void;
}

export function ScoringModal({
  result,
  passedOut,
  skat,
  playerNames,
  theme,
  onNextRound,
}: ScoringModalProps) {
  if (passedOut || !result) {
    return (
      <div
        data-testid="scoring-modal"
        className="w-full max-w-md rounded-2xl bg-stone-950/92 border border-stone-700 p-5 shadow-2xl text-center"
      >
        <h2 className="text-xl font-bold text-amber-300 mb-2">Eingepasst</h2>
        <p className="text-sm text-stone-300 mb-4">
          Alle drei Spieler haben gepasst. Nach offizieller ISkO wird nicht gespielt — der nächste Geber gibt neu.
        </p>
        <button
          type="button"
          data-testid="btn-next-round"
          onClick={onNextRound}
          className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold cursor-pointer transition"
        >
          Neu geben
        </button>
      </div>
    );
  }

  const breakdown = buildScoringBreakdown(result);

  return (
    <div
      data-testid="scoring-modal"
      className="w-full max-w-md rounded-2xl bg-stone-950/95 border border-amber-500/40 p-5 shadow-2xl"
    >
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs uppercase tracking-wider text-stone-400">
          Alleinspieler: {playerNames[result.declarer]}
        </span>
        {result.endReason === 'claimed' && (
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-900/70 text-emerald-300">
            Rest beansprucht
          </span>
        )}
        {result.endReason === 'conceded' && (
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-rose-900/70 text-rose-300">
            Aufgegeben
          </span>
        )}
      </div>

      <h2
        className={[
          'text-xl font-black mb-1',
          result.won ? 'text-emerald-400' : 'text-rose-400',
        ].join(' ')}
      >
        {breakdown.headline}
      </h2>
      <p className="text-sm font-semibold text-amber-200 mb-3">{breakdown.formula}</p>

      <div className="rounded-xl bg-stone-900/90 border border-stone-800 p-3 space-y-1.5 text-xs mb-3">
        {breakdown.lines.map((line) => (
          <div key={line.label} className="flex justify-between gap-2">
            <span className="text-stone-400">{line.label}</span>
            <span
              className={
                line.highlight === 'positive'
                  ? 'font-bold text-emerald-400'
                  : line.highlight === 'negative'
                    ? 'font-bold text-rose-400'
                    : 'font-semibold text-stone-100'
              }
            >
              {line.value}
            </span>
          </div>
        ))}
      </div>

      {breakdown.overbidExplanation && (
        <div className="rounded-xl bg-rose-950/60 border border-rose-500/40 p-2.5 text-xs text-rose-200 mb-3">
          {breakdown.overbidExplanation}
        </div>
      )}

      {skat.length === 2 && (
        <div className="flex items-center justify-between rounded-xl bg-stone-900/60 px-3 py-2 mb-4 text-xs text-stone-300">
          <span>Im Skat lagen:</span>
          <div className="flex items-center gap-2 font-semibold text-stone-100">
            {skat.map((c) => (
              <span key={c.id} className="inline-flex items-center gap-1">
                {theme.renderSuitIcon(c.suit, 'w-3.5 h-3.5')}
                {cardLabel(c)}
              </span>
            ))}
          </div>
        </div>
      )}

      <button
        type="button"
        data-testid="btn-next-round"
        onClick={onNextRound}
        className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-sm sm:text-base cursor-pointer transition"
      >
        Nächstes Spiel
      </button>
    </div>
  );
}
