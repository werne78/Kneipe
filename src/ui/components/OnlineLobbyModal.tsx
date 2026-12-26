import { useState } from 'react';
import {
  deleteOnlineSession,
  loadSavedPlayerName,
} from '../../net/sessionStore';
import {
  buildInviteUrl,
  isValidRoomCode,
  normalizeRoomCode,
  type InviteParams,
  type OnlineSessionRecord,
} from '../../net/types';
import type { OnlineRoomController } from '../../net/useOnlineRoom';
import type { GameModeId } from './RulesWizardModal';

const GAME_LABELS: Record<GameModeId, string> = {
  skat: 'Skat',
  schafkopf: 'Schafkopf',
  doppelkopf: 'Doppelkopf',
};

interface OnlineLobbyModalProps {
  room: OnlineRoomController;
  initialInvite?: InviteParams | null;
  onClose: () => void;
  onEnterGame: (game: GameModeId) => void;
  onHostStartGame: (game: GameModeId) => void;
}

export function OnlineLobbyModal({
  room,
  initialInvite,
  onClose,
  onEnterGame,
  onHostStartGame,
}: OnlineLobbyModalProps) {
  const [tab, setTab] = useState<'create' | 'join'>(initialInvite ? 'join' : 'create');
  const [selectedGame, setSelectedGame] = useState<GameModeId>(initialInvite?.game ?? 'skat');
  const [playerName, setPlayerName] = useState(() => loadSavedPlayerName());
  const [joinCode, setJoinCode] = useState(initialInvite?.roomCode ?? '');
  const [copiedMode, setCopiedMode] = useState<'code' | 'link' | null>(null);

  const activeSession = room.session;
  const activeInviteUrl = activeSession
    ? buildInviteUrl(activeSession.roomCode, activeSession.game)
    : '';
  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleCopy = async (text: string, mode: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMode(mode);
      window.setTimeout(() => setCopiedMode(null), 1800);
    } catch {
      // ignore
    }
  };

  const handleNativeShare = async () => {
    if (!activeSession || !canNativeShare) return;
    try {
      await navigator.share({
        title: `Kneipe – ${GAME_LABELS[activeSession.game]}-Tisch`,
        text: `Spiel mit mir eine Runde ${GAME_LABELS[activeSession.game]}! Raumcode: ${activeSession.roomCode}`,
        url: activeInviteUrl,
      });
    } catch {
      // Nutzer hat Teilen-Dialog abgebrochen
    }
  };

  const handleResume = async (record: OnlineSessionRecord) => {
    await room.resumeSession(record);
    if (record.started) {
      onEnterGame(record.game);
    }
  };

  const handleDeleteSaved = (id: string) => {
    deleteOnlineSession(id);
    room.refreshSavedSessions();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        data-testid="online-lobby-modal"
        className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl bg-stone-950 border border-amber-500/40 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-stone-800 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-black text-amber-300">Mit Freunden spielen (P2P)</h2>
            <p className="text-[11px] text-stone-400">
              Direkt Peer-to-Peer per 4-stelligem Code · Mehrere Spiele parallel möglich
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-stone-400 hover:text-white px-2 py-1 text-sm cursor-pointer"
            aria-label="Lobby schließen"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* AKTIVER WARTERAUM */}
          {activeSession ? (
            <div className="space-y-4">
              <div className="rounded-2xl bg-emerald-950/50 border border-emerald-500/30 p-4 text-center">
                <div className="text-xs text-emerald-200/80 mb-1">
                  {GAME_LABELS[activeSession.game]} ·{' '}
                  {activeSession.role === 'host' ? 'Du bist Gastgeber' : 'Gast'}
                </div>
                <div className="flex items-center justify-center gap-3 my-1">
                  <span
                    data-testid="lobby-room-code"
                    className="font-mono text-3xl sm:text-4xl font-black tracking-[0.25em] text-amber-300 pl-2"
                  >
                    {activeSession.roomCode}
                  </span>
                  <button
                    type="button"
                    data-testid="btn-copy-room-code"
                    onClick={() => handleCopy(activeSession.roomCode, 'code')}
                    className="px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs font-semibold text-stone-200 cursor-pointer"
                  >
                    {copiedMode === 'code' ? 'Code kopiert ✓' : 'Code kopieren'}
                  </button>
                </div>
                <div className="mt-2.5 pt-2.5 border-t border-emerald-500/20 space-y-2">
                  <div className="flex items-center justify-center gap-2 flex-wrap">
                    <button
                      type="button"
                      data-testid="btn-copy-invite-link"
                      onClick={() => handleCopy(activeInviteUrl, 'link')}
                      className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-xs font-bold text-amber-200 cursor-pointer transition"
                    >
                      {copiedMode === 'link' ? 'Direktlink kopiert ✓' : 'Direktlink kopieren'}
                    </button>
                    {canNativeShare && (
                      <button
                        type="button"
                        data-testid="btn-share-invite-link"
                        onClick={() => void handleNativeShare()}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white cursor-pointer transition"
                      >
                        Teilen …
                      </button>
                    )}
                  </div>
                  <div
                    data-testid="lobby-invite-url"
                    className="text-[11px] font-mono text-stone-300/90 bg-stone-950/60 border border-white/10 rounded-lg px-2.5 py-1.5 break-all select-all"
                  >
                    {activeInviteUrl}
                  </div>
                </div>
              </div>

              {/* Verbindungsstatus */}
              <div className="flex items-center justify-between text-xs px-3 py-2 rounded-xl bg-stone-900 border border-stone-800">
                <span className="text-stone-400">Verbindungsstatus</span>
                <span
                  data-testid="lobby-health"
                  className={
                    room.health === 'connected'
                      ? 'text-emerald-400 font-bold'
                      : 'text-amber-300 font-semibold animate-pulse'
                  }
                >
                  {room.health === 'connected'
                    ? '● Verbunden'
                    : room.health === 'reconnecting'
                      ? '◌ Verbinde neu …'
                      : '◌ Verbinde …'}
                </span>
              </div>

              {/* Sitzplätze */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-stone-300">Tisch-Plätze</div>
                {activeSession.seats.length === 0 ? (
                  <div className="text-xs text-stone-400 py-3 text-center bg-stone-900/60 rounded-xl">
                    Suche Gastgeber für Raum {activeSession.roomCode} …
                  </div>
                ) : (
                  activeSession.seats.map((seat) => (
                    <div
                      key={seat.index}
                      data-testid={`lobby-seat-${seat.index}`}
                      className="flex items-center justify-between px-3 py-2 rounded-xl bg-stone-900 border border-stone-800 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-stone-800 flex items-center justify-center text-[10px] font-bold text-stone-400">
                          {seat.index + 1}
                        </span>
                        <span className="font-semibold text-stone-100">{seat.name}</span>
                        {seat.index === activeSession.mySeat && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                            Du
                          </span>
                        )}
                      </div>
                      <div>
                        {seat.isAI ? (
                          <span className="text-stone-400">KI-Platz</span>
                        ) : seat.index === 0 ? (
                          <span className="text-emerald-400 font-semibold">Host ✓</span>
                        ) : seat.connected ? (
                          seat.checkOk ? (
                            <span
                              data-testid={`seat-check-ok-${seat.index}`}
                              className="text-emerald-400 font-semibold"
                            >
                              OK{seat.pingMs !== null ? ` (${seat.pingMs} ms)` : ''} ✓
                            </span>
                          ) : (
                            <span className="text-amber-300">Verbunden (ungeprüft)</span>
                          )
                        ) : (
                          <span className="text-rose-400">Getrennt</span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>

              {room.checkStatusText && (
                <div
                  data-testid="connection-check-status"
                  className="rounded-xl bg-stone-900 border border-amber-500/30 p-2.5 text-xs text-amber-200"
                >
                  {room.checkStatusText}
                </div>
              )}

              {room.lastError && (
                <div className="rounded-xl bg-rose-950/60 border border-rose-500/40 p-2.5 text-xs text-rose-200">
                  {room.lastError}
                </div>
              )}

              {/* Host-Aktionen: erst Verbindung prüfen, dann starten */}
              {activeSession.role === 'host' ? (
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    data-testid="btn-check-connection"
                    disabled={room.checkInProgress}
                    onClick={() => void room.runConnectionCheck()}
                    className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white font-bold text-sm cursor-pointer transition"
                  >
                    {room.checkInProgress
                      ? 'Prüfe Verbindung …'
                      : 'Verbindung zu allen prüfen'}
                  </button>
                  <button
                    type="button"
                    data-testid="btn-start-online-game"
                    disabled={!room.allHumansChecked}
                    onClick={() => onHostStartGame(activeSession.game)}
                    className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-stone-800 disabled:text-stone-500 text-white font-extrabold text-sm cursor-pointer transition"
                  >
                    {activeSession.started ? 'Zurück an den Tisch' : 'Spiel starten'}
                  </button>
                  {!room.allHumansChecked && (
                    <p className="text-[11px] text-stone-400 text-center">
                      Bitte führe vor dem Start kurz den Verbindungs-Check aus.
                    </p>
                  )}
                </div>
              ) : (
                <div className="text-center text-xs text-amber-200 py-2">
                  {activeSession.started ? (
                    <button
                      type="button"
                      onClick={() => onEnterGame(activeSession.game)}
                      className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm cursor-pointer"
                    >
                      An den Tisch wechseln
                    </button>
                  ) : (
                    'Warte darauf, dass der Gastgeber den Verbindungs-Check abschließt und das Spiel startet …'
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => room.disconnectRoom()}
                className="w-full py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-stone-400 text-xs cursor-pointer"
              >
                Andere Online-Tische anzeigen
              </button>
            </div>
          ) : (
            <>
              {/* PARALLELE GESPEICHERTE ONLINE-TISCHE */}
              {room.savedSessions.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                    Deine parallelen Online-Tische ({room.savedSessions.length})
                  </div>
                  <div className="space-y-2">
                    {room.savedSessions.map((s) => (
                      <div
                        key={s.id}
                        data-testid={`saved-session-${s.roomCode}`}
                        className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-stone-900 border border-stone-700/80"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-black text-amber-300 tracking-wider">
                              {s.roomCode}
                            </span>
                            <span className="text-xs font-bold text-white">
                              {GAME_LABELS[s.game]}
                            </span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-stone-800 text-stone-300">
                              {s.role === 'host' ? 'Host' : 'Gast'}
                            </span>
                          </div>
                          <div className="text-[11px] text-stone-400">
                            {s.started ? 'Partie läuft' : 'Warteraum'} · als {s.myName}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleResume(s)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                          >
                            Öffnen
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSaved(s.id)}
                            className="px-2 py-1.5 rounded-lg bg-stone-800 hover:bg-rose-900/70 text-stone-400 hover:text-rose-200 text-xs cursor-pointer"
                            title="Tisch entfernen"
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TABS: NEU ERÖFFNEN / BEITRETEN */}
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-stone-900 border border-stone-800">
                <button
                  type="button"
                  data-testid="tab-create-room"
                  onClick={() => setTab('create')}
                  className={`py-2 rounded-lg text-xs font-bold cursor-pointer transition ${
                    tab === 'create'
                      ? 'bg-amber-500 text-stone-950'
                      : 'text-stone-300 hover:text-white'
                  }`}
                >
                  Tisch eröffnen
                </button>
                <button
                  type="button"
                  data-testid="tab-join-room"
                  onClick={() => setTab('join')}
                  className={`py-2 rounded-lg text-xs font-bold cursor-pointer transition ${
                    tab === 'join'
                      ? 'bg-amber-500 text-stone-950'
                      : 'text-stone-300 hover:text-white'
                  }`}
                >
                  Mit Code beitreten
                </button>
              </div>

              {/* Gemeinsame Felder: Spielart & Name */}
              <div className="space-y-3">
                {initialInvite && tab === 'join' && (
                  <div
                    data-testid="invite-detected-banner"
                    className="rounded-xl bg-emerald-950/60 border border-emerald-500/40 px-3 py-2 text-xs text-emerald-200"
                  >
                    Einladung für <strong>{GAME_LABELS[initialInvite.game]}</strong> (Raum{' '}
                    <span className="font-mono font-bold text-amber-300">
                      {initialInvite.roomCode}
                    </span>
                    ) erkannt. Prüfe deinen Namen und tritt bei!
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1.5">
                    Spielart
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['skat', 'schafkopf', 'doppelkopf'] as const).map((g) => (
                      <button
                        key={g}
                        type="button"
                        data-testid={`online-game-${g}`}
                        onClick={() => setSelectedGame(g)}
                        className={`py-2 rounded-xl text-xs font-bold border cursor-pointer transition ${
                          selectedGame === g
                            ? 'bg-amber-500/20 text-amber-200 border-amber-400'
                            : 'bg-stone-900 text-stone-300 border-stone-700'
                        }`}
                      >
                        {GAME_LABELS[g]}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1">
                    Dein Name am Tisch
                  </label>
                  <input
                    type="text"
                    data-testid="input-player-name"
                    maxLength={18}
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    placeholder="z. B. Tobias"
                    className="w-full px-3 py-2 rounded-xl bg-stone-900 border border-stone-700 text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>

                {tab === 'join' && (
                  <div>
                    <label className="block text-xs font-semibold text-stone-300 mb-1">
                      4-stelliger Raumcode
                    </label>
                    <input
                      type="text"
                      data-testid="input-room-code"
                      maxLength={4}
                      value={joinCode}
                      onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
                      placeholder="z. B. K7M4"
                      className="w-full px-3 py-2.5 rounded-xl bg-stone-900 border border-stone-700 font-mono text-xl font-black tracking-[0.3em] text-center uppercase text-amber-300 focus:outline-none focus:border-amber-400"
                    />
                  </div>
                )}

                {tab === 'create' ? (
                  <button
                    type="button"
                    data-testid="btn-create-room"
                    onClick={() => void room.createRoom(selectedGame, playerName)}
                    className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-extrabold text-sm cursor-pointer transition"
                  >
                    4-stelligen Raumcode erstellen
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid="btn-join-room"
                    disabled={!isValidRoomCode(joinCode)}
                    onClick={() => void room.joinRoom(joinCode, selectedGame, playerName)}
                    className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-stone-800 disabled:text-stone-500 text-white font-extrabold text-sm cursor-pointer transition"
                  >
                    Raum {joinCode || '····'} beitreten
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
