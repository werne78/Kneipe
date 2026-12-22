import { useState } from 'react';
import { GAME_TYPE_NAMES, SUITS } from '../../engine/deck';
import type { Card, Declaration, GameType } from '../../engine/types';
import { buildDeclarationPreview } from '../../explain/scoringBreakdown';
import type { CardTheme } from '../../themes/types';

interface DeclarationModalProps {
  knownDeclarerCards: readonly Card[];
  bidValue: number;
  handGame: boolean;
  theme: CardTheme;
  onConfirm: (declaration: Declaration) => void;
}

const GAME_OPTIONS: readonly GameType[] = [...SUITS, 'grand', 'null'];

export function DeclarationModal({
  knownDeclarerCards,
  bidValue,
  handGame,
  theme,
  onConfirm,
}: DeclarationModalProps) {
  const [gameType, setGameType] = useState<GameType>('eichel');
  const [schneiderAnnounced, setSchneiderAnnounced] = useState(false);
  const [schwarzAnnounced, setSchwarzAnnounced] = useState(false);
  const [ouvert, setOuvert] = useState(false);

  const isNull = gameType === 'null';

  const declaration: Declaration = {
    gameType,
    hand: handGame,
    schneiderAnnounced: isNull ? false : schneiderAnnounced || schwarzAnnounced || ouvert,
    schwarzAnnounced: isNull ? false : schwarzAnnounced || ouvert,
    ouvert,
  };

  const preview = buildDeclarationPreview(declaration, knownDeclarerCards, bidValue);

  const handleSelectGame = (gt: GameType) => {
    setGameType(gt);
    if (gt === 'null') {
      setSchneiderAnnounced(false);
      setSchwarzAnnounced(false);
      setOuvert(false);
    }
  };

  return (
    <div
      data-testid="declaration-modal"
      className="w-full max-w-lg rounded-2xl bg-stone-950/92 border border-amber-500/40 p-4 sm:p-5 shadow-2xl backdrop-blur-md"
    >
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-base sm:text-lg font-bold text-amber-300">
          Spiel ansagen {handGame ? '(Handspiel)' : ''}
        </h2>
        <span className="text-xs px-2.5 py-1 rounded-full bg-stone-800 text-stone-200">
          Reizwert: <strong className="text-amber-300">{bidValue}</strong>
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2 mb-3">
        {GAME_OPTIONS.map((gt) => {
          const active = gameType === gt;
          return (
            <button
              key={gt}
              type="button"
              data-testid={`declare-type-${gt}`}
              onClick={() => handleSelectGame(gt)}
              className={[
                'flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl font-bold text-sm border transition cursor-pointer',
                active
                  ? 'bg-amber-500 text-stone-950 border-amber-300 shadow-md'
                  : 'bg-stone-900/90 text-stone-200 border-stone-700 hover:border-stone-500',
              ].join(' ')}
            >
              {gt !== 'grand' && gt !== 'null' && theme.renderSuitIcon(gt, 'w-4 h-4')}
              <span>{GAME_TYPE_NAMES[gt]}</span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-2 mb-3 text-xs">
        {!isNull && handGame && (
          <>
            <label className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-stone-900 border border-stone-700 cursor-pointer">
              <input
                type="checkbox"
                checked={declaration.schneiderAnnounced}
                onChange={(e) => {
                  setSchneiderAnnounced(e.target.checked);
                  if (!e.target.checked) {
                    setSchwarzAnnounced(false);
                    setOuvert(false);
                  }
                }}
              />
              Schneider angesagt
            </label>
            <label className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-stone-900 border border-stone-700 cursor-pointer">
              <input
                type="checkbox"
                checked={declaration.schwarzAnnounced}
                onChange={(e) => {
                  setSchwarzAnnounced(e.target.checked);
                  if (e.target.checked) setSchneiderAnnounced(true);
                  else setOuvert(false);
                }}
              />
              Schwarz angesagt
            </label>
          </>
        )}
        {(isNull || handGame) && (
          <label className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-stone-900 border border-stone-700 cursor-pointer">
            <input
              type="checkbox"
              checked={ouvert}
              onChange={(e) => {
                setOuvert(e.target.checked);
                if (e.target.checked && !isNull) {
                  setSchneiderAnnounced(true);
                  setSchwarzAnnounced(true);
                }
              }}
            />
            Ouvert (offen spielen)
          </label>
        )}
      </div>

      <div
        data-testid="declaration-preview"
        className="rounded-xl bg-stone-900/90 border border-stone-700/80 p-3 mb-4 text-xs"
      >
        <div className="font-semibold text-stone-300 mb-1.5 flex items-center justify-between">
          <span>Reizwert-Rechner (ISkO)</span>
          {preview.spitzenText && (
            <span className="text-amber-300 font-normal truncate max-w-[60%]">
              {preview.spitzenText}
            </span>
          )}
        </div>
        <div className="space-y-1">
          {preview.lines.map((line) => (
            <div key={line.label} className="flex justify-between text-stone-300">
              <span>{line.label}</span>
              <span
                className={
                  line.highlight === 'positive'
                    ? 'font-bold text-emerald-400'
                    : line.highlight === 'warning'
                      ? 'font-bold text-amber-400'
                      : 'font-semibold text-stone-100'
                }
              >
                {line.value}
              </span>
            </div>
          ))}
        </div>
        {preview.warning && (
          <div className="mt-2 p-2 rounded-lg bg-amber-950/70 border border-amber-500/40 text-amber-200 leading-snug">
            {preview.warning}
          </div>
        )}
      </div>

      <button
        type="button"
        data-testid="btn-confirm-declaration"
        onClick={() => onConfirm(declaration)}
        className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm sm:text-base shadow-lg cursor-pointer transition"
      >
        {preview.gameLabel} spielen
      </button>
    </div>
  );
}
