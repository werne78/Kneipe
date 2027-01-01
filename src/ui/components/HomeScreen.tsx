import type { Card, CardId } from '../../engine/types';
import type { CardTheme } from '../../themes/types';
import type { GameModeId } from './RulesWizardModal';

interface HomeScreenProps {
  theme: CardTheme;
  onlineTableCount: number;
  onSelectGame: (game: GameModeId) => void;
  onOpenRules: (game: GameModeId) => void;
  onOpenOnlineLobby: () => void;
  onOpenSettings: () => void;
}

const GAMES: readonly {
  id: GameModeId;
  title: string;
  badge: string;
  meta: string;
  description: string;
  previewCard: Card;
}[] = [
  {
    id: 'skat',
    title: 'Skat',
    badge: 'ISkO',
    meta: '3 Spieler · 32 Karten · 1 gegen 2',
    description:
      'Der Klassiker nach offizieller Skatordnung: Reizen, Skat drücken, Farbspiel, Grand & Null gegen lokale 3-Stufen-KI.',
    previewCard: { id: 'eichel-unter' as CardId, suit: 'eichel', rank: 'unter' },
  },
  {
    id: 'schafkopf',
    title: 'Schafkopf',
    badge: 'Bayerisch',
    meta: '4 Spieler · 32 Karten · 2 gegen 2',
    description:
      'Sauspiel mit geheimer Rufsau, Wenz und Farbsolo. 14 Trümpfe (Ober, Unter, Herz) und knackige 8 Stiche.',
    previewCard: { id: 'eichel-ober' as CardId, suit: 'eichel', rank: 'ober' },
  },
  {
    id: 'doppelkopf',
    title: 'Doppelkopf',
    badge: '48 Karten',
    meta: '4 Spieler · Doppeltes Deck · Re vs. Kontra',
    description:
      'Dullen, Damen, Buben & Karo: Geheime Teams über die Kreuz-Damen, Re/Kontra-Ansagen, Fuchs & Karlchen.',
    previewCard: { id: 'herz-10' as CardId, suit: 'herz', rank: '10' },
  },
];

export function HomeScreen({
  theme,
  onlineTableCount,
  onSelectGame,
  onOpenRules,
  onOpenOnlineLobby,
  onOpenSettings,
}: HomeScreenProps) {
  return (
    <div
      data-testid="home-screen"
      className="min-h-full w-full felt-table wood-rim text-stone-100 flex flex-col justify-between overflow-y-auto"
    >
      {/* Top Bar */}
      <header className="flex items-center justify-between px-4 sm:px-6 py-3 bg-stone-950/55 border-b border-white/10">
        <div className="flex items-center gap-2">
          <span className="font-black text-xl sm:text-2xl text-amber-400 tracking-tight">
            Kneipe
          </span>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-500/30 text-emerald-300 font-medium">
            100% Offline
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="btn-online-lobby"
            onClick={onOpenOnlineLobby}
            className="px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer transition"
          >
            <span>Mit Freunden</span>
            {onlineTableCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-amber-400 text-stone-950 text-[10px] font-black">
                {onlineTableCount}
              </span>
            )}
          </button>
          <button
            type="button"
            data-testid="btn-settings"
            onClick={onOpenSettings}
            className="px-3 py-1.5 rounded-xl bg-stone-900/90 hover:bg-stone-800 border border-white/10 text-xs sm:text-sm font-medium flex items-center gap-1.5 cursor-pointer transition"
          >
            <span>⚙</span>
            <span className="hidden sm:inline">Einstellungen</span>
          </button>
        </div>
      </header>

      {/* Hero & Spielauswahl */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-6 sm:py-10 max-w-5xl mx-auto w-full">
        <div className="text-center mb-6 sm:mb-8">
          <h1 className="text-2xl sm:text-4xl font-black text-white tracking-tight">
            Welches Spiel liegt auf dem Tisch?
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100/80 mt-2 max-w-xl mx-auto">
            Spiele Skat, Schafkopf oder Doppelkopf komplett lokal gegen Computergegner — ohne Tracking, mit Deutschem &amp; Französischem Blatt und interaktiver Regelerklärung.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full">
          {GAMES.map((game) => (
            <div
              key={game.id}
              data-testid={`game-card-${game.id}`}
              className="rounded-2xl bg-stone-950/75 border border-amber-500/25 hover:border-amber-400/60 p-4 sm:p-5 shadow-2xl backdrop-blur-xs flex flex-col justify-between transition"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-xl font-black text-amber-300">{game.title}</h2>
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200 border border-amber-400/30">
                        {game.badge}
                      </span>
                    </div>
                    <div className="text-[11px] text-stone-400 mt-0.5">{game.meta}</div>
                  </div>
                  <div className="w-12 h-18 shrink-0 rotate-6 shadow-lg">
                    {theme.renderCardFace(game.previewCard)}
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-stone-300 leading-relaxed mb-5">
                  {game.description}
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  data-testid={`play-${game.id}`}
                  onClick={() => onSelectGame(game.id)}
                  className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-extrabold text-sm shadow-lg cursor-pointer transition"
                >
                  {game.title} spielen
                </button>
                <button
                  type="button"
                  data-testid={`rules-${game.id}`}
                  onClick={() => onOpenRules(game.id)}
                  className="w-full py-2 px-4 rounded-xl bg-stone-800/90 hover:bg-stone-700 text-stone-200 border border-white/10 font-semibold text-xs sm:text-sm cursor-pointer transition"
                >
                  Regeln lernen
                </button>
              </div>
            </div>
          ))}
        </div>
      </main>

      {/* Footer */}
      <footer className="px-4 py-3 text-center text-[11px] text-emerald-200/65">
        Aktives Kartenblatt: <strong className="text-amber-300">{theme.name}</strong> · Open-Source (MIT) · Keine Datenerhebung
      </footer>
    </div>
  );
}
