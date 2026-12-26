import { useState } from 'react';
import { loadSettings, saveSettings, type AppSettings } from '../storage/localStore';
import { CARD_THEMES } from '../themes';
import { DoppelkopfTable } from './components/DoppelkopfTable';
import { HomeScreen } from './components/HomeScreen';
import { RulesWizardModal, type GameModeId } from './components/RulesWizardModal';
import { SchafkopfTable } from './components/SchafkopfTable';
import { SettingsModal } from './components/SettingsModal';
import { SkatTable } from './components/SkatTable';

type ActiveView = 'home' | GameModeId;

function getInitialView(): ActiveView {
  try {
    const param = new URLSearchParams(window.location.search).get('game');
    if (param === 'skat' || param === 'schafkopf' || param === 'doppelkopf') {
      return param;
    }
  } catch {
    // ignore
  }
  return 'home';
}

export function App() {
  const [view, setView] = useState<ActiveView>(() => getInitialView());
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [showSettings, setShowSettings] = useState(false);
  const [rulesGame, setRulesGame] = useState<GameModeId | null>(null);

  const theme = CARD_THEMES[settings.cardTheme] ?? CARD_THEMES['german-classic'];

  const updateSettings = (next: AppSettings) => {
    setSettings(next);
    saveSettings(next);
  };

  return (
    <>
      {view === 'home' && (
        <HomeScreen
          theme={theme}
          onSelectGame={(game) => setView(game)}
          onOpenRules={(game) => setRulesGame(game)}
          onOpenSettings={() => setShowSettings(true)}
        />
      )}

      {view === 'skat' && (
        <SkatTable
          theme={theme}
          settings={settings}
          onBackToHome={() => setView('home')}
          onOpenRules={() => setRulesGame('skat')}
          onOpenSettings={() => setShowSettings(true)}
        />
      )}

      {view === 'schafkopf' && (
        <SchafkopfTable
          theme={theme}
          settings={settings}
          onBackToHome={() => setView('home')}
          onOpenRules={() => setRulesGame('schafkopf')}
          onOpenSettings={() => setShowSettings(true)}
        />
      )}

      {view === 'doppelkopf' && (
        <DoppelkopfTable
          theme={theme}
          settings={settings}
          onBackToHome={() => setView('home')}
          onOpenRules={() => setRulesGame('doppelkopf')}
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

      {rulesGame && (
        <RulesWizardModal
          game={rulesGame}
          theme={theme}
          onClose={() => setRulesGame(null)}
          onStartGame={view === 'home' ? (g) => setView(g) : undefined}
        />
      )}
    </>
  );
}
