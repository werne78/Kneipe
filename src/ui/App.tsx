import { useEffect, useState } from 'react';
import { createInitialGameState } from '../engine/stateMachine';
import { createInitialDokoState } from '../games/doppelkopf/engine';
import { createInitialSchafkopfState } from '../games/schafkopf/engine';
import { parseInviteParams, type InviteParams } from '../net/types';
import { useOnlineRoom } from '../net/useOnlineRoom';
import { loadSettings, saveSettings, type AppSettings } from '../storage/localStore';
import { CARD_THEMES } from '../themes';
import { DoppelkopfTable } from './components/DoppelkopfTable';
import { HomeScreen } from './components/HomeScreen';
import { OnlineLobbyModal } from './components/OnlineLobbyModal';
import { RulesWizardModal, type GameModeId } from './components/RulesWizardModal';
import { SchafkopfTable } from './components/SchafkopfTable';
import { SettingsModal } from './components/SettingsModal';
import { SkatTable } from './components/SkatTable';

type ActiveView = 'home' | GameModeId;

function getInitialView(): ActiveView {
  try {
    const params = new URLSearchParams(window.location.search);
    // Bei einem Einladungslink (?join=XXXX) bleiben wir auf der Startseite und öffnen die Lobby
    if (params.has('join')) {
      return 'home';
    }
    const param = params.get('game');
    if (param === 'skat' || param === 'schafkopf' || param === 'doppelkopf') {
      return param;
    }
  } catch {
    // ignore
  }
  return 'home';
}

export function App() {
  const [initialInvite, setInitialInvite] = useState<InviteParams | null>(() =>
    typeof window !== 'undefined' ? parseInviteParams(window.location.search) : null,
  );
  const [view, setView] = useState<ActiveView>(() => getInitialView());
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [showSettings, setShowSettings] = useState(false);
  const [showOnlineLobby, setShowOnlineLobby] = useState(() => initialInvite !== null);
  const [rulesGame, setRulesGame] = useState<GameModeId | null>(null);

  const onlineRoom = useOnlineRoom();
  const theme = CARD_THEMES[settings.cardTheme] ?? CARD_THEMES['german-classic'];

  // Einladungs-Parameter nach dem Auslesen sauber aus der Adresszeile entfernen
  useEffect(() => {
    if (!initialInvite) return;
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('join')) {
        url.searchParams.delete('join');
        url.searchParams.delete('game');
        window.history.replaceState({}, '', url.toString());
      }
    } catch {
      // ignore
    }
  }, [initialInvite]);

  const updateSettings = (next: AppSettings) => {
    setSettings(next);
    saveSettings(next);
  };

  // Wenn ein Gast im Warteraum ist und der Host das Spiel startet -> automatisch an den Tisch wechseln!
  useEffect(() => {
    const sess = onlineRoom.session;
    if (sess && sess.role === 'guest' && sess.started && showOnlineLobby) {
      setShowOnlineLobby(false);
      setView(sess.game);
    }
  }, [onlineRoom.session, showOnlineLobby]);

  const handleSelectOfflineGame = (game: GameModeId) => {
    // Offline-Einzelspiel trennt ggf. aktive Online-Sitzung (bleibt aber gespeichert!)
    if (onlineRoom.session) {
      onlineRoom.disconnectRoom();
    }
    setView(game);
  };

  const handleHostStartOnlineGame = (game: GameModeId) => {
    const sess = onlineRoom.session;
    if (!sess) return;
    if (!sess.started || !sess.snapshot) {
      const initialState =
        game === 'skat'
          ? createInitialGameState(0, Date.now())
          : game === 'schafkopf'
            ? createInitialSchafkopfState(0, Date.now())
            : createInitialDokoState(0, Date.now());
      onlineRoom.markStarted(initialState);
    }
    setShowOnlineLobby(false);
    setView(game);
  };

  const activeSessionKey = onlineRoom.session?.id ?? 'offline';

  return (
    <>
      {view === 'home' && (
        <HomeScreen
          theme={theme}
          onlineTableCount={onlineRoom.savedSessions.length}
          onSelectGame={handleSelectOfflineGame}
          onOpenRules={(game) => setRulesGame(game)}
          onOpenOnlineLobby={() => setShowOnlineLobby(true)}
          onOpenSettings={() => setShowSettings(true)}
        />
      )}

      {view === 'skat' && (
        <SkatTable
          key={`skat-${activeSessionKey}`}
          theme={theme}
          settings={settings}
          onlineRoom={onlineRoom.session?.game === 'skat' ? onlineRoom : undefined}
          onBackToHome={() => setView('home')}
          onOpenRules={() => setRulesGame('skat')}
          onOpenOnlineLobby={() => setShowOnlineLobby(true)}
          onOpenSettings={() => setShowSettings(true)}
        />
      )}

      {view === 'schafkopf' && (
        <SchafkopfTable
          key={`schafkopf-${activeSessionKey}`}
          theme={theme}
          settings={settings}
          onlineRoom={onlineRoom.session?.game === 'schafkopf' ? onlineRoom : undefined}
          onBackToHome={() => setView('home')}
          onOpenRules={() => setRulesGame('schafkopf')}
          onOpenOnlineLobby={() => setShowOnlineLobby(true)}
          onOpenSettings={() => setShowSettings(true)}
        />
      )}

      {view === 'doppelkopf' && (
        <DoppelkopfTable
          key={`doppelkopf-${activeSessionKey}`}
          theme={theme}
          settings={settings}
          onlineRoom={onlineRoom.session?.game === 'doppelkopf' ? onlineRoom : undefined}
          onBackToHome={() => setView('home')}
          onOpenRules={() => setRulesGame('doppelkopf')}
          onOpenOnlineLobby={() => setShowOnlineLobby(true)}
          onOpenSettings={() => setShowSettings(true)}
        />
      )}

      {showSettings && (
        <SettingsModal
          settings={settings}
          onChange={updateSettings}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showOnlineLobby && (
        <OnlineLobbyModal
          room={onlineRoom}
          initialInvite={initialInvite}
          onClose={() => {
            setShowOnlineLobby(false);
            setInitialInvite(null);
          }}
          onEnterGame={(game) => {
            setShowOnlineLobby(false);
            setInitialInvite(null);
            setView(game);
          }}
          onHostStartGame={handleHostStartOnlineGame}
        />
      )}

      {rulesGame && (
        <RulesWizardModal
          game={rulesGame}
          theme={theme}
          onClose={() => setRulesGame(null)}
          onStartGame={view === 'home' ? handleSelectOfflineGame : undefined}
        />
      )}
    </>
  );
}
