import type { ScoreSheetEntry } from '../../storage/localStore';

interface ScoreSheetModalProps {
  entries: readonly ScoreSheetEntry[];
  playerNames: readonly [string, string, string];
  onClose: () => void;
  onReset: () => void;
}

export function ScoreSheetModal({
  entries,
  playerNames,
  onClose,
  onReset,
}: ScoreSheetModalProps) {
  const totals = entries.length > 0 ? entries[entries.length - 1].totals : [0, 0, 0];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        data-testid="scoresheet-modal"
        className="w-full max-w-lg max-h-[85vh] flex flex-col rounded-2xl bg-stone-950 border border-stone-700 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-stone-800">
          <h2 className="font-bold text-amber-300">Skat-Punkteliste (lokal)</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-stone-400 hover:text-white px-2 py-1 text-sm cursor-pointer"
          >
            Schließen ✕
          </button>
        </div>

        <div className="overflow-y-auto flex-1 p-3">
          {entries.length === 0 ? (
            <p className="text-center text-sm text-stone-400 py-8">
              Noch keine Spiele abgerechnet.
            </p>
          ) : (
            <table className="w-full text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="text-stone-400 border-b border-stone-800">
                  <th className="py-1.5 text-left">#</th>
                  <th className="py-1.5 text-left">Spiel</th>
                  <th className="py-1.5 text-right">{playerNames[0]}</th>
                  <th className="py-1.5 text-right">{playerNames[1]}</th>
                  <th className="py-1.5 text-right">{playerNames[2]}</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <tr key={entry.roundNumber} className="border-b border-stone-900">
                    <td className="py-1.5 text-stone-500">{entry.roundNumber}</td>
                    <td className="py-1.5 text-stone-200">
                      {entry.gameLabel}
                      {entry.declarer !== null && (
                        <span
                          className={`ml-1.5 text-[11px] ${
                            entry.won ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          ({entry.pointsDelta > 0 ? `+${entry.pointsDelta}` : entry.pointsDelta})
                        </span>
                      )}
                    </td>
                    <td className="py-1.5 text-right font-mono">{entry.totals[0]}</td>
                    <td className="py-1.5 text-right font-mono">{entry.totals[1]}</td>
                    <td className="py-1.5 text-right font-mono">{entry.totals[2]}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-bold text-amber-300 border-t border-stone-700">
                  <td colSpan={2} className="py-2">
                    Gesamt
                  </td>
                  <td className="py-2 text-right font-mono">{totals[0]}</td>
                  <td className="py-2 text-right font-mono">{totals[1]}</td>
                  <td className="py-2 text-right font-mono">{totals[2]}</td>
                </tr>
              </tfoot>
            </table>
          )}
        </div>

        <div className="flex items-center justify-between px-4 py-3 border-t border-stone-800 bg-stone-900/50">
          <button
            type="button"
            onClick={onReset}
            disabled={entries.length === 0}
            className="text-xs text-rose-400 hover:text-rose-300 disabled:opacity-40 cursor-pointer"
          >
            Liste zurücksetzen
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs font-semibold cursor-pointer"
          >
            Fertig
          </button>
        </div>
      </div>
    </div>
  );
}
