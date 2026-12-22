import { AI_DIFFICULTY_LABELS, type AIDifficulty } from '../../ai/types';
import type { AppSettings } from '../../storage/localStore';

interface SettingsModalProps {
  settings: AppSettings;
  onChange: (next: AppSettings) => void;
  onClose: () => void;
}

const DIFFICULTIES: readonly AIDifficulty[] = ['beginner', 'intermediate', 'strong'];

export function SettingsModal({ settings, onChange, onClose }: SettingsModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        data-testid="settings-modal"
        className="w-full max-w-md rounded-2xl bg-stone-950 border border-stone-700 p-5 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-amber-300">Einstellungen</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-stone-400 hover:text-white text-sm cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div>
          <label className="block text-xs font-semibold text-stone-300 mb-1.5">
            Spielstärke Anna (Links)
          </label>
          <div className="grid grid-cols-3 gap-2">
            {DIFFICULTIES.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => onChange({ ...settings, leftAIDifficulty: d })}
                className={`py-2 rounded-lg text-xs font-semibold border cursor-pointer transition ${
                  settings.leftAIDifficulty === d
                    ? 'bg-amber-500 text-stone-950 border-amber-300'
                    : 'bg-stone-900 text-stone-300 border-stone-700 hover:border-stone-500'
                }`}
              >
                {AI_DIFFICULTY_LABELS[d]}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-stone-300 mb-1.5">
            Spielstärke Bernd (Rechts)
          </label>
          <div className="grid grid-cols-3 gap-2">
            {DIFFICULTIES.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => onChange({ ...settings, rightAIDifficulty: d })}
                className={`py-2 rounded-lg text-xs font-semibold border cursor-pointer transition ${
                  settings.rightAIDifficulty === d
                    ? 'bg-amber-500 text-stone-950 border-amber-300'
                    : 'bg-stone-900 text-stone-300 border-stone-700 hover:border-stone-500'
                }`}
              >
                {AI_DIFFICULTY_LABELS[d]}
              </button>
            ))}
          </div>
        </div>

        <label className="flex items-center justify-between p-3 rounded-xl bg-stone-900 border border-stone-800 cursor-pointer">
          <div>
            <div className="text-sm font-medium text-stone-100">
              Spielbare Karten hervorheben
            </div>
            <div className="text-[11px] text-stone-400">
              Nicht spielbare Karten bleiben antippbar für die Regelerklärung.
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.highlightLegalCards}
            onChange={(e) =>
              onChange({ ...settings, highlightLegalCards: e.target.checked })
            }
            className="w-4 h-4 accent-amber-500"
          />
        </label>

        <div>
          <div className="flex justify-between text-xs text-stone-300 mb-1">
            <span>KI-Zugverzögerung</span>
            <span>{settings.aiDelayMs} ms</span>
          </div>
          <input
            type="range"
            min={100}
            max={1200}
            step={50}
            value={settings.aiDelayMs}
            onChange={(e) =>
              onChange({ ...settings, aiDelayMs: Number(e.target.value) })
            }
            className="w-full accent-amber-500"
          />
        </div>

        <div className="rounded-xl bg-emerald-950/40 border border-emerald-800/50 p-3 text-[11px] text-emerald-200/90 leading-relaxed">
          <strong>Kneipe — 100% Offline & Open-Source (MIT):</strong> Alle KI-Züge laufen lokal auf deinem Gerät. Kein Tracking, keine Server-Verbindung, offizielle Regeln nach ISkO.
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-sm font-bold cursor-pointer"
        >
          Fertig
        </button>
      </div>
    </div>
  );
}
