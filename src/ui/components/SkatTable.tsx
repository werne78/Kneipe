import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AI_DIFFICULTY_LABELS, buildAIView, verifyClaimRest } from '../../ai';
import { getSeatRole, SEAT_ROLE_NAMES } from '../../engine/deck';
import { getLegalCards } from '../../engine/rules';
import { createInitialGameState, dispatchAction, getActivePlayer } from '../../engine/stateMachine';
import type {
  Card,
  CardId,
  Declaration,
  GameAction,
  GameState,
  PlayerIndex,
  Trick,
} from '../../engine/types';
import { explainIllegalMove } from '../../explain/illegalMove';
import { formatDeclarationName } from '../../explain/scoringBreakdown';
import type { IllegalMoveExplanation } from '../../explain/types';
import type { OnlineRoomController } from '../../net/useOnlineRoom';
import {
  loadScoreSheet,
  saveScoreSheet,
  type AppSettings,
  type ScoreSheetEntry,
} from '../../storage/localStore';
import type { CardTheme } from '../../themes/types';
import { useAIWorker } from '../hooks/useAIWorker';
import { getThrowStyle } from '../utils/throwAnimation';
import { BiddingPanel } from './BiddingPanel';
import { CardButton } from './CardButton';
import { DeclarationModal } from './DeclarationModal';
import { HandFan } from './HandFan';
import { ScoreSheetModal } from './ScoreSheetModal';
import { ScoringModal } from './ScoringModal';

const DEFAULT_NAMES: readonly [string, string, string] = ['Du', 'Anna', 'Bernd'];

function getInitialSeed(): number {
  try {
    const param = new URLSearchParams(window.location.search).get('seed');
    if (param !== null && !Number.isNaN(Number(param))) {
      return Number(param);
    }
  } catch {
    // ignore
  }
  return Date.now();
}

interface SkatTableProps {
  theme: CardTheme;
  settings: AppSettings;
  onlineRoom?: OnlineRoomController;
  onBackToHome: () => void;
  onOpenRules: () => void;
  onOpenOnlineLobby?: () => void;
  onOpenSettings: () => void;
}

export function SkatTable({
  theme,
  settings,
  onlineRoom,
  onBackToHome,
  onOpenRules,
  onOpenOnlineLobby,
  onOpenSettings,
}: SkatTableProps) {
  const { requestAction } = useAIWorker();

  const session = onlineRoom?.session?.game === 'skat' ? onlineRoom.session : null;
  const isOnline = session !== null;
  const isHost = !isOnline || session.role === 'host';
  const mySeat = (isOnline ? session.mySeat : 0) as PlayerIndex;

  const playerNames: readonly [string, string, string] = useMemo(() => {
    if (!session || session.seats.length < 3) return DEFAULT_NAMES;
    return [
      session.seats[0]?.name ?? DEFAULT_NAMES[0],
      session.seats[1]?.name ?? DEFAULT_NAMES[1],
      session.seats[2]?.name ?? DEFAULT_NAMES[2],
    ];
  }, [session]);

  const [scores, setScores] = useState<ScoreSheetEntry[]>(() => loadScoreSheet());
  const [gameState, setGameState] = useState<GameState>(() => {
    if (session?.snapshot) {
      return session.snapshot as GameState;
    }
    return createInitialGameState(0, getInitialSeed());
  });

  const [selectedDiscards, setSelectedDiscards] = useState<CardId[]>([]);
  const [explanation, setExplanation] = useState<IllegalMoveExplanation | null>(null);
  const [infoBanner, setInfoBanner] = useState<string | null>(null);
  const [pausedTrick, setPausedTrick] = useState<Trick | null>(null);
  const [showLastTrick, setShowLastTrick] = useState(false);
  const [showScoreSheet, setShowScoreSheet] = useState(false);

  const recordedSeedRef = useRef<number | null>(null);
  const aiBusyRef = useRef(false);

  const activePlayer = getActivePlayer(gameState);

  // Wenn Host gerade online startet und noch kein Snapshot existiert -> initial publizieren
  useEffect(() => {
    if (isOnline && isHost && onlineRoom && session && !session.snapshot) {
      onlineRoom.hostPublishState(gameState);
    }
  }, [isOnline, isHost, onlineRoom, session, gameState]);

  // Host empfängt Züge von Gästen; Gast empfängt gefilterten State vom Host
  useEffect(() => {
    if (!isOnline || !onlineRoom) return;

    if (isHost) {
      onlineRoom.onRemoteAction((rawAction, fromSeat) => {
        const action = rawAction as GameAction;
        if ('player' in action && action.player !== fromSeat) return;
        setGameState((curr) => {
          try {
            const next = dispatchAction(curr, action);
            if (next.completedTricks.length > curr.completedTricks.length) {
              setPausedTrick(next.completedTricks[next.completedTricks.length - 1]);
            }
            onlineRoom.hostPublishState(next);
            return next;
          } catch {
            return curr;
          }
        });
      });
    } else {
      onlineRoom.onStateSync((rawState) => {
        const next = rawState as GameState;
        setGameState((curr) => {
          if (next.completedTricks.length > curr.completedTricks.length) {
            setPausedTrick(next.completedTricks[next.completedTricks.length - 1]);
          }
          return next;
        });
      });
    }
  }, [isOnline, isHost, onlineRoom]);

  const submitAction = useCallback(
    (action: GameAction) => {
      setExplanation(null);
      setInfoBanner(null);

      if (isOnline && !isHost && onlineRoom) {
        onlineRoom.guestSendAction(action);
        return;
      }

      setGameState((curr) => {
        const next = dispatchAction(curr, action);
        if (next.completedTricks.length > curr.completedTricks.length) {
          setPausedTrick(next.completedTricks[next.completedTricks.length - 1]);
        }
        if (isOnline && isHost && onlineRoom) {
          onlineRoom.hostPublishState(next);
        }
        return next;
      });
    },
    [isOnline, isHost, onlineRoom],
  );

  // Lokale Skatliste aktualisieren
  useEffect(() => {
    if (
      (gameState.phase === 'SCORING' || gameState.phase === 'PASSED_OUT') &&
      recordedSeedRef.current !== gameState.seed
    ) {
      recordedSeedRef.current = gameState.seed;
      setScores((prev) => {
        const lastTotals = prev.length > 0 ? prev[prev.length - 1].totals : [0, 0, 0];
        const nextTotals: [number, number, number] = [
          lastTotals[0],
          lastTotals[1],
          lastTotals[2],
        ];
        let entry: ScoreSheetEntry;
        if (gameState.phase === 'PASSED_OUT' || !gameState.result) {
          entry = {
            roundNumber: prev.length + 1,
            declarer: null,
            gameLabel: 'Eingepasst',
            bidValue: 0,
            pointsDelta: 0,
            won: true,
            totals: nextTotals,
          };
        } else {
          const res = gameState.result;
          nextTotals[res.declarer] += res.finalScore;
          entry = {
            roundNumber: prev.length + 1,
            declarer: res.declarer,
            gameLabel: `${playerNames[res.declarer]}: ${formatDeclarationName(res.declaration)}`,
            bidValue: res.bidValue,
            pointsDelta: res.finalScore,
            won: res.won,
            totals: nextTotals,
          };
        }
        const updated = [...prev, entry];
        saveScoreSheet(updated);
        return updated;
      });
    }
  }, [gameState, playerNames]);

  useEffect(() => {
    if (!pausedTrick) return;
    const isFinalTrick = gameState.phase === 'SCORING';
    const pauseMs = isFinalTrick
      ? Math.max(1100, settings.aiDelayMs + 750)
      : Math.max(250, Math.min(950, settings.aiDelayMs + 350));
    const timer = window.setTimeout(() => {
      setPausedTrick(null);
    }, pauseMs);
    return () => window.clearTimeout(timer);
  }, [pausedTrick, settings.aiDelayMs, gameState.phase]);

  // KI-Züge (offline für 1 & 2; online nur beim Host für Plätze mit isAI === true)
  useEffect(() => {
    if (pausedTrick) return;
    if (activePlayer === null) return;
    if (!isHost) return;

    const isAISeat = isOnline
      ? Boolean(session?.seats[activePlayer]?.isAI)
      : activePlayer !== 0;

    if (!isAISeat) return;
    if (aiBusyRef.current) return;

    aiBusyRef.current = true;
    let cancelled = false;

    const difficulty =
      activePlayer === 1 ? settings.leftAIDifficulty : settings.rightAIDifficulty;
    const view = buildAIView(gameState, activePlayer);
    const seed = gameState.seed + gameState.completedTricks.length * 97 + activePlayer * 13;

    const timer = window.setTimeout(() => {
      requestAction(view, difficulty, seed)
        .then((action) => {
          if (cancelled) return;
          setGameState((curr) => {
            const next = dispatchAction(curr, action);
            if (next.completedTricks.length > curr.completedTricks.length) {
              setPausedTrick(next.completedTricks[next.completedTricks.length - 1]);
            }
            if (isOnline && onlineRoom) {
              onlineRoom.hostPublishState(next);
            }
            return next;
          });
        })
        .catch(() => {
          // ignore
        })
        .finally(() => {
          aiBusyRef.current = false;
        });
    }, settings.aiDelayMs);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      aiBusyRef.current = false;
    };
  }, [activePlayer, gameState, pausedTrick, requestAction, settings, isHost, isOnline, session, onlineRoom]);

  const legalCardIds = useMemo(() => {
    if (
      gameState.phase !== 'TRICK_PLAY' ||
      activePlayer !== mySeat ||
      pausedTrick !== null ||
      !gameState.declaration
    ) {
      return new Set<CardId>();
    }
    const legal = getLegalCards(
      gameState.hands[mySeat],
      gameState.currentTrick,
      gameState.declaration.gameType,
    );
    return new Set(legal.map((c) => c.id));
  }, [gameState, activePlayer, mySeat, pausedTrick]);

  const handleHumanCardClick = (card: Card) => {
    if (pausedTrick) return;

    if (gameState.phase === 'DISCARDING' && gameState.declarer === mySeat) {
      setSelectedDiscards((prev) => {
        if (prev.includes(card.id)) {
          return prev.filter((id) => id !== card.id);
        }
        if (prev.length >= 2) {
          return [prev[1], card.id];
        }
        return [...prev, card.id];
      });
      return;
    }

    if (gameState.phase === 'TRICK_PLAY' && activePlayer === mySeat && gameState.declaration) {
      const exp = explainIllegalMove(
        card,
        gameState.hands[mySeat],
        gameState.currentTrick,
        gameState.declaration.gameType,
      );
      if (exp) {
        setExplanation(exp);
        return;
      }

      submitAction({
        type: 'PLAY_CARD',
        player: mySeat,
        cardId: card.id,
      });
    }
  };

  const handleConfirmDiscard = () => {
    if (selectedDiscards.length !== 2) return;
    submitAction({
      type: 'DISCARD',
      player: mySeat,
      cards: [selectedDiscards[0], selectedDiscards[1]],
    });
    setSelectedDiscards([]);
  };

  const handleDeclare = (declaration: Declaration) => {
    submitAction({
      type: 'DECLARE',
      player: mySeat,
      declaration,
    });
  };

  const handleClaimRest = () => {
    if (isOnline && !isHost) {
      setInfoBanner('„Rest gehört mir" wird im Online-Modus vom Gastgeber geprüft.');
      return;
    }
    const check = verifyClaimRest(gameState);
    if (!check.allowed) {
      setInfoBanner(check.reason);
      return;
    }
    submitAction({ type: 'CLAIM_REST', player: mySeat });
  };

  const handleConcede = () => {
    submitAction({ type: 'CONCEDE', player: mySeat });
  };

  const handleNextRound = () => {
    if (isOnline && !isHost) return;
    const nextDealer = ((gameState.dealer + 1) % 3) as PlayerIndex;
    const fresh = createInitialGameState(nextDealer, Date.now());
    setSelectedDiscards([]);
    setExplanation(null);
    setInfoBanner(null);
    setPausedTrick(null);
    setShowLastTrick(false);
    setGameState(fresh);
    if (isOnline && onlineRoom) {
      onlineRoom.hostPublishState(fresh);
    }
  };

  const displayedTrick = pausedTrick ?? gameState.currentTrick;
  const lastCompletedTrick =
    gameState.completedTricks.length > 0
      ? gameState.completedTricks[gameState.completedTricks.length - 1]
      : null;

  const canInspectLastTrick =
    lastCompletedTrick !== null &&
    pausedTrick === null &&
    (gameState.currentTrick?.plays.length ?? 0) === 0;

  const totals = scores.length > 0 ? scores[scores.length - 1].totals : [0, 0, 0];

  const knownDeclarerCards =
    gameState.declarer === mySeat
      ? [...gameState.hands[mySeat], ...(gameState.pickedUpSkat ? gameState.skat : [])]
      : [];

  // Gegner relativ zu mySeat (links = mySeat + 1, rechts = mySeat + 2)
  const opponentSeats: readonly [PlayerIndex, PlayerIndex] = [
    ((mySeat + 1) % 3) as PlayerIndex,
    ((mySeat + 2) % 3) as PlayerIndex,
  ];

  return (
    <div className="h-full w-full felt-table wood-rim flex flex-col justify-between overflow-hidden text-stone-100">
      <header className="flex items-center justify-between gap-2 px-3 py-2 bg-stone-950/65 border-b border-white/10 backdrop-blur-xs z-30">
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="btn-back-home"
            onClick={onBackToHome}
            className="px-2 py-1 rounded-lg bg-stone-800/90 hover:bg-stone-700 text-xs font-semibold border border-white/10 cursor-pointer"
          >
            ← Menü
          </button>
          <span className="font-black text-amber-400 tracking-tight text-sm sm:text-base">
            Skat
          </span>
          {isOnline && session && (
            <button
              type="button"
              data-testid="btn-room-badge"
              onClick={onOpenOnlineLobby}
              className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-bold border cursor-pointer ${
                onlineRoom?.health === 'connected'
                  ? 'bg-emerald-950/80 text-emerald-300 border-emerald-500/40'
                  : 'bg-amber-950/80 text-amber-300 border-amber-500/40 animate-pulse'
              }`}
              title="Online-Tische & Verbindungsstatus"
            >
              {onlineRoom?.health === 'connected' ? '●' : '◌'} {session.roomCode}
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {canInspectLastTrick && (
            <button
              type="button"
              data-testid="btn-last-trick"
              onClick={() => setShowLastTrick((v) => !v)}
              className="px-2 py-1 rounded-lg bg-stone-800/90 hover:bg-stone-700 text-[11px] sm:text-xs font-medium border border-white/10 cursor-pointer"
            >
              Letzter Stich
            </button>
          )}
          {gameState.phase === 'TRICK_PLAY' && gameState.declarer === mySeat && !pausedTrick && (
            <>
              <button
                type="button"
                data-testid="btn-claim-rest"
                onClick={handleClaimRest}
                className="px-2 py-1 rounded-lg bg-emerald-800/80 hover:bg-emerald-700 text-[11px] sm:text-xs font-medium border border-emerald-500/30 cursor-pointer"
              >
                Rest
              </button>
              <button
                type="button"
                data-testid="btn-concede"
                onClick={handleConcede}
                className="px-2 py-1 rounded-lg bg-rose-900/70 hover:bg-rose-800 text-[11px] sm:text-xs font-medium border border-rose-500/30 cursor-pointer"
              >
                Aufgeben
              </button>
            </>
          )}
          <button
            type="button"
            data-testid="btn-scoresheet"
            onClick={() => setShowScoreSheet(true)}
            className="px-2 py-1 rounded-lg bg-stone-800/90 hover:bg-stone-700 text-[11px] sm:text-xs font-medium border border-white/10 cursor-pointer"
          >
            Liste ({totals[mySeat]})
          </button>
          <button
            type="button"
            onClick={onOpenRules}
            className="px-2 py-1 rounded-lg bg-stone-800/90 hover:bg-stone-700 text-xs font-bold border border-white/10 cursor-pointer"
            title="Skat-Regeln"
          >
            ?
          </button>
          <button
            type="button"
            data-testid="btn-settings"
            onClick={onOpenSettings}
            className="px-2 py-1 rounded-lg bg-stone-800/90 hover:bg-stone-700 text-xs font-medium border border-white/10 cursor-pointer"
            aria-label="Einstellungen"
          >
            ⚙
          </button>
        </div>
      </header>

      {gameState.declaration && (
        <div
          data-testid="active-game-badge"
          className="w-full px-3 py-1.5 bg-stone-950/50 border-b border-amber-500/25 flex items-center justify-center flex-wrap gap-x-3 gap-y-0.5 text-xs z-20"
        >
          <span className="inline-flex items-center gap-1.5 font-bold text-amber-300">
            {gameState.declaration.gameType !== 'grand' &&
              gameState.declaration.gameType !== 'null' &&
              theme.renderSuitIcon(gameState.declaration.gameType, 'w-4 h-4')}
            {formatDeclarationName(gameState.declaration)}
          </span>
          {gameState.declarer !== null && (
            <span className="text-stone-300">
              Alleinspieler: <strong className="text-white">{playerNames[gameState.declarer]}</strong>
            </span>
          )}
          <span className="text-stone-400">
            Reizwert: <strong className="text-stone-200">{gameState.bidValue}</strong>
          </span>
          {(gameState.phase === 'TRICK_PLAY' || pausedTrick !== null) && (
            <span className="text-stone-400">
              Stich <strong className="text-stone-200">{Math.min(10, gameState.completedTricks.length + (pausedTrick ? 0 : 1))}/10</strong>
            </span>
          )}
        </div>
      )}

      <div className="flex items-start justify-between px-3 sm:px-6 pt-2 gap-2">
        {opponentSeats.map((p) => {
          const isTurn = activePlayer === p && !pausedTrick;
          const isDeclarer = gameState.declarer === p;
          const role = SEAT_ROLE_NAMES[getSeatRole(p, gameState.dealer)];
          const seatInfo = session?.seats[p];
          const diff =
            p === 1 ? settings.leftAIDifficulty : settings.rightAIDifficulty;

          return (
            <div
              key={p}
              className={[
                'flex items-center gap-2.5 px-3 py-2 rounded-xl bg-stone-950/60 border transition max-w-[48%]',
                isTurn ? 'border-amber-400 shadow-lg shadow-amber-500/15' : 'border-white/10',
              ].join(' ')}
            >
              <div className="w-8 h-11 shrink-0 hidden xs:block sm:block">
                {theme.renderCardBack()}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-xs sm:text-sm truncate">
                    {playerNames[p]}
                  </span>
                  {isDeclarer && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500 text-stone-950 font-bold">
                      Allein
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-stone-400 flex items-center gap-1.5">
                  <span>{role}</span>
                  <span>·</span>
                  <span>{gameState.hands[p].length} K.</span>
                  {!isOnline ? (
                    <span className="hidden sm:inline">· {AI_DIFFICULTY_LABELS[diff]}</span>
                  ) : seatInfo && !seatInfo.isAI ? (
                    <span className={seatInfo.connected ? 'text-emerald-400' : 'text-amber-400'}>
                      · {seatInfo.connected ? 'Online' : 'Reconnect …'}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <main className="flex-1 flex flex-col items-center justify-center px-3 py-2 relative min-h-0">
        {explanation && (
          <div
            data-testid="illegal-move-banner"
            role="alert"
            className="absolute top-1 left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-md rounded-xl bg-stone-950/95 border border-amber-400/70 p-3 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-amber-300 uppercase tracking-wide">
                  Regel-Hinweis: {explanation.title}
                </div>
                <div className="text-xs sm:text-sm font-semibold text-white mt-0.5">
                  {explanation.summary}
                </div>
                <p className="text-xs text-stone-300 mt-1 leading-relaxed">
                  {explanation.detail}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExplanation(null)}
                className="text-stone-400 hover:text-white text-xs px-1 cursor-pointer"
                aria-label="Hinweis schließen"
              >
                ✕
              </button>
            </div>
          </div>
        )}

        {infoBanner && !explanation && (
          <div
            data-testid="info-banner"
            className="absolute top-1 left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-md rounded-xl bg-stone-950/95 border border-sky-400/60 p-3 shadow-2xl flex items-start justify-between gap-2 text-xs text-sky-100"
          >
            <span>{infoBanner}</span>
            <button
              type="button"
              onClick={() => setInfoBanner(null)}
              className="text-stone-400 hover:text-white cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {showLastTrick && lastCompletedTrick && (
          <div
            data-testid="last-trick-overlay"
            className="absolute top-2 z-30 rounded-2xl bg-stone-950/95 border border-stone-600 p-3 shadow-2xl flex flex-col items-center gap-2"
          >
            <div className="flex items-center justify-between w-full gap-4 text-xs text-stone-300">
              <span>
                Letzter Stich — Gewinner:{' '}
                <strong className="text-amber-300">
                  {playerNames[lastCompletedTrick.winner!]}
                </strong>{' '}
                ({lastCompletedTrick.points} Augen)
              </span>
              <button
                type="button"
                onClick={() => setShowLastTrick(false)}
                className="text-stone-400 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="flex items-center gap-3">
              {lastCompletedTrick.plays.map((p) => (
                <div key={p.card.id} className="flex flex-col items-center gap-1">
                  <CardButton card={p.card} theme={theme} size="sm" />
                  <span className="text-[10px] text-stone-400">{playerNames[p.player]}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {gameState.phase === 'BIDDING' && (
          <BiddingPanel
            bidding={gameState.bidding}
            dealer={gameState.dealer}
            playerNames={playerNames}
            isHumanTurn={activePlayer === mySeat}
            onBid={(val) => submitAction({ type: 'BID', player: mySeat, value: val })}
            onHold={() => submitAction({ type: 'HOLD', player: mySeat })}
            onPass={() => submitAction({ type: 'PASS', player: mySeat })}
          />
        )}

        {gameState.phase === 'SKAT_DECISION' && gameState.declarer === mySeat && (
          <div
            data-testid="skat-decision-panel"
            className="w-full max-w-md rounded-2xl bg-stone-950/88 border border-amber-500/40 p-5 shadow-2xl text-center"
          >
            <h2 className="text-lg font-bold text-amber-300 mb-1">
              Du hast das Reizen gewonnen ({gameState.bidValue})!
            </h2>
            <p className="text-xs sm:text-sm text-stone-300 mb-4">
              Möchtest du den Skat aufnehmen oder ein Handspiel wagen (+1 Gewinnstufe)?
            </p>
            <div className="flex justify-center gap-3 mb-4">
              <div className="w-14 h-21">{theme.renderCardBack()}</div>
              <div className="w-14 h-21">{theme.renderCardBack()}</div>
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                data-testid="btn-pickup-skat"
                onClick={() => submitAction({ type: 'PICK_UP_SKAT', player: mySeat })}
                className="flex-1 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-sm cursor-pointer transition"
              >
                Skat aufnehmen
              </button>
              <button
                type="button"
                data-testid="btn-play-hand"
                onClick={() => submitAction({ type: 'PLAY_HAND', player: mySeat })}
                className="flex-1 py-2.5 px-4 rounded-xl bg-stone-700 hover:bg-stone-600 text-stone-100 font-semibold text-sm cursor-pointer transition"
              >
                Hand spielen
              </button>
            </div>
          </div>
        )}

        {gameState.phase === 'DISCARDING' && gameState.declarer === mySeat && (
          <div
            data-testid="discard-panel"
            className="w-full max-w-md rounded-2xl bg-stone-950/88 border border-amber-500/40 p-4 shadow-2xl text-center"
          >
            <h2 className="text-base sm:text-lg font-bold text-amber-300">
              2 Karten in den Skat drücken
            </h2>
            <p className="text-xs text-stone-300 mt-1 mb-3">
              Wähle unten auf deiner Hand genau zwei Karten aus ({selectedDiscards.length}/2 gewählt).
            </p>
            <button
              type="button"
              data-testid="btn-confirm-discard"
              disabled={selectedDiscards.length !== 2}
              onClick={handleConfirmDiscard}
              className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-stone-700 disabled:text-stone-400 text-white font-bold text-sm cursor-pointer transition"
            >
              Ausgewählte Karten drücken
            </button>
          </div>
        )}

        {gameState.phase === 'DECLARATION' && gameState.declarer === mySeat && (
          <DeclarationModal
            knownDeclarerCards={knownDeclarerCards}
            bidValue={gameState.bidValue}
            handGame={!gameState.pickedUpSkat}
            theme={theme}
            onConfirm={handleDeclare}
          />
        )}

        {(gameState.phase === 'SKAT_DECISION' ||
          gameState.phase === 'DISCARDING' ||
          gameState.phase === 'DECLARATION') &&
          gameState.declarer !== mySeat &&
          gameState.declarer !== null && (
            <div className="px-5 py-3 rounded-xl bg-stone-950/80 border border-white/10 text-sm text-amber-200 animate-pulse">
              {playerNames[gameState.declarer]} schaut in den Skat und wählt das Spiel …
            </div>
          )}

        {(gameState.phase === 'TRICK_PLAY' || pausedTrick !== null) && displayedTrick && (
          <div
            data-testid="trick-area"
            className="flex flex-col items-center justify-center gap-2 w-full"
          >
            <div className="relative w-64 h-44 sm:w-80 sm:h-52 flex items-center justify-center">
              {displayedTrick.plays.length === 0 ? (
                <div className="text-xs sm:text-sm text-emerald-200/70 border border-dashed border-emerald-400/30 rounded-2xl px-6 py-8 text-center">
                  {activePlayer === mySeat
                    ? 'Du spielst aus — wähle eine Karte!'
                    : `${playerNames[activePlayer!]} spielt aus …`}
                </div>
              ) : (
                displayedTrick.plays.map((play, idx) => {
                  const relativePlayer = (play.player - mySeat + 3) % 3;
                  return (
                    <div
                      key={`${displayedTrick.index}-${play.card.id}`}
                      data-testid={`thrown-card-${play.player}`}
                      style={getThrowStyle(relativePlayer, 3, play.card.id, displayedTrick.index, idx)}
                      className="card-thrown flex flex-col items-center gap-1"
                    >
                      <CardButton card={play.card} theme={theme} size="md" />
                      <span
                        className={[
                          'text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full shadow-md',
                          displayedTrick.winner === play.player
                            ? 'bg-amber-500 text-stone-950 ring-2 ring-amber-200/80'
                            : 'bg-stone-950/85 text-stone-200 border border-white/10',
                        ].join(' ')}
                      >
                        {playerNames[play.player]}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
            {pausedTrick && pausedTrick.winner !== undefined && (
              <div className="text-xs font-semibold text-amber-300 bg-stone-950/75 px-3 py-1 rounded-full z-30">
                Stich geht an {playerNames[pausedTrick.winner]} ({pausedTrick.points} Augen)
              </div>
            )}
          </div>
        )}

        {(gameState.phase === 'SCORING' || gameState.phase === 'PASSED_OUT') && !pausedTrick && (
          <ScoringModal
            result={gameState.result}
            passedOut={gameState.phase === 'PASSED_OUT'}
            skat={gameState.skat}
            playerNames={playerNames}
            theme={theme}
            onNextRound={handleNextRound}
          />
        )}
      </main>

      <footer className="w-full px-2 sm:px-4 pb-3 pt-1 bg-gradient-to-t from-black/60 to-transparent">
        <div className="flex items-center justify-between max-w-3xl mx-auto px-2 mb-1.5 text-[11px] text-stone-300">
          <div className="flex items-center gap-2">
            <span className="font-bold text-white">{playerNames[mySeat]}</span>
            <span className="px-1.5 py-0.5 rounded bg-stone-800/80 text-stone-300">
              {SEAT_ROLE_NAMES[getSeatRole(mySeat, gameState.dealer)]}
            </span>
            {gameState.declarer === mySeat && (
              <span className="px-1.5 py-0.5 rounded bg-amber-500 text-stone-950 font-bold">
                Alleinspieler
              </span>
            )}
          </div>
          {gameState.phase === 'TRICK_PLAY' && activePlayer === mySeat && !pausedTrick && (
            <span className="text-amber-300 font-semibold animate-pulse">
              Du bist am Zug
            </span>
          )}
        </div>

        <HandFan
          theme={theme}
          items={gameState.hands[mySeat].map((card) => {
            const isDiscardPhase =
              gameState.phase === 'DISCARDING' && gameState.declarer === mySeat;
            const isTrickTurn =
              gameState.phase === 'TRICK_PLAY' &&
              activePlayer === mySeat &&
              pausedTrick === null;
            const isLegal = legalCardIds.has(card.id);
            const isSelected = selectedDiscards.includes(card.id);

            return {
              key: card.id,
              card,
              selected: isSelected,
              dimmed: isTrickTurn && settings.highlightLegalCards && !isLegal,
              highlighted: isTrickTurn && settings.highlightLegalCards && isLegal,
              playableState: isTrickTurn ? (isLegal ? 'true' : 'false') : 'idle',
              onClick:
                isDiscardPhase || isTrickTurn
                  ? () => handleHumanCardClick(card)
                  : undefined,
            };
          })}
        />
      </footer>

      {showScoreSheet && (
        <ScoreSheetModal
          entries={scores}
          playerNames={playerNames}
          onClose={() => setShowScoreSheet(false)}
          onReset={() => {
            setScores([]);
            saveScoreSheet([]);
          }}
        />
      )}
    </div>
  );
}
