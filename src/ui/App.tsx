import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { AI_DIFFICULTY_LABELS, buildAIView, verifyClaimRest } from '../ai';
import { getSeatRole, SEAT_ROLE_NAMES } from '../engine/deck';
import { getLegalCards } from '../engine/rules';
import { createInitialGameState, dispatchAction, getActivePlayer } from '../engine/stateMachine';
import type { Card, CardId, Declaration, GameState, PlayerIndex, Trick } from '../engine/types';
import { explainIllegalMove } from '../explain/illegalMove';
import { formatDeclarationName } from '../explain/scoringBreakdown';
import type { IllegalMoveExplanation } from '../explain/types';
import {
  loadScoreSheet,
  loadSettings,
  saveScoreSheet,
  saveSettings,
  type AppSettings,
  type ScoreSheetEntry,
} from '../storage/localStore';
import { CARD_THEMES } from '../themes';
import { BiddingPanel } from './components/BiddingPanel';
import { CardButton } from './components/CardButton';
import { DeclarationModal } from './components/DeclarationModal';
import { ScoreSheetModal } from './components/ScoreSheetModal';
import { ScoringModal } from './components/ScoringModal';
import { SettingsModal } from './components/SettingsModal';
import { useAIWorker } from './hooks/useAIWorker';

const PLAYER_NAMES: readonly [string, string, string] = ['Du', 'Anna', 'Bernd'];

function stableJitter(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1000) / 500 - 1;
}

function getThrowStyle(
  player: PlayerIndex,
  cardId: string,
  trickIndex: number,
  playOrder: number,
): CSSProperties {
  const jX = stableJitter(`${cardId}-${trickIndex}-x`);
  const jY = stableJitter(`${cardId}-${trickIndex}-y`);
  const jR = stableJitter(`${cardId}-${trickIndex}-r`);

  let fromX = 0;
  let fromY = 170;
  let fromRot = jR * 22;
  let toX = jX * 14;
  let toY = 22 + jY * 9;
  let toRot = jR * 9;

  if (player === 1) {
    fromX = -210;
    fromY = -130;
    fromRot = -30 + jR * 14;
    toX = -38 + jX * 12;
    toY = -14 + jY * 10;
    toRot = -9 + jR * 8;
  } else if (player === 2) {
    fromX = 210;
    fromY = -130;
    fromRot = 30 + jR * 14;
    toX = 38 + jX * 12;
    toY = -14 + jY * 10;
    toRot = 9 + jR * 8;
  }

  return {
    '--from-x': `${fromX}px`,
    '--from-y': `${fromY}px`,
    '--from-rot': `${fromRot.toFixed(1)}deg`,
    '--to-x': `${toX.toFixed(1)}px`,
    '--to-y': `${toY.toFixed(1)}px`,
    '--to-rot': `${toRot.toFixed(1)}deg`,
    zIndex: 10 + playOrder * 5,
  } as CSSProperties;
}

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

export function App() {
  const { requestAction } = useAIWorker();

  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const theme = CARD_THEMES[settings.cardTheme] ?? CARD_THEMES['german-classic'];
  const [scores, setScores] = useState<ScoreSheetEntry[]>(() => loadScoreSheet());
  const [gameState, setGameState] = useState<GameState>(() =>
    createInitialGameState(0, getInitialSeed()),
  );

  const [selectedDiscards, setSelectedDiscards] = useState<CardId[]>([]);
  const [explanation, setExplanation] = useState<IllegalMoveExplanation | null>(null);
  const [infoBanner, setInfoBanner] = useState<string | null>(null);
  const [pausedTrick, setPausedTrick] = useState<Trick | null>(null);
  const [showLastTrick, setShowLastTrick] = useState(false);
  const [showScoreSheet, setShowScoreSheet] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const recordedSeedRef = useRef<number | null>(null);
  const aiBusyRef = useRef(false);

  const activePlayer = getActivePlayer(gameState);

  const updateSettings = (next: AppSettings) => {
    setSettings(next);
    saveSettings(next);
  };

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
            gameLabel: `${PLAYER_NAMES[res.declarer]}: ${formatDeclarationName(res.declaration)}`,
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
  }, [gameState]);

  const applyAndCheckTrickPause = useCallback(
    (nextState: GameState, prevCompletedCount: number) => {
      setExplanation(null);
      setInfoBanner(null);
      if (nextState.completedTricks.length > prevCompletedCount) {
        const justFinished = nextState.completedTricks[nextState.completedTricks.length - 1];
        setPausedTrick(justFinished);
      }
      setGameState(nextState);
    },
    [],
  );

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

  useEffect(() => {
    if (pausedTrick) return;
    if (activePlayer === null || activePlayer === 0) return;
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
  }, [activePlayer, gameState, pausedTrick, requestAction, settings]);

  const legalCardIds = useMemo(() => {
    if (
      gameState.phase !== 'TRICK_PLAY' ||
      activePlayer !== 0 ||
      pausedTrick !== null ||
      !gameState.declaration
    ) {
      return new Set<CardId>();
    }
    const legal = getLegalCards(
      gameState.hands[0],
      gameState.currentTrick,
      gameState.declaration.gameType,
    );
    return new Set(legal.map((c) => c.id));
  }, [gameState, activePlayer, pausedTrick]);

  const handleHumanCardClick = (card: Card) => {
    if (pausedTrick) return;

    if (gameState.phase === 'DISCARDING' && gameState.declarer === 0) {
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

    if (gameState.phase === 'TRICK_PLAY' && activePlayer === 0 && gameState.declaration) {
      const exp = explainIllegalMove(
        card,
        gameState.hands[0],
        gameState.currentTrick,
        gameState.declaration.gameType,
      );
      if (exp) {
        setExplanation(exp);
        return;
      }

      const next = dispatchAction(gameState, {
        type: 'PLAY_CARD',
        player: 0,
        cardId: card.id,
      });
      applyAndCheckTrickPause(next, gameState.completedTricks.length);
    }
  };

  const handleConfirmDiscard = () => {
    if (selectedDiscards.length !== 2) return;
    const next = dispatchAction(gameState, {
      type: 'DISCARD',
      player: 0,
      cards: [selectedDiscards[0], selectedDiscards[1]],
    });
    setSelectedDiscards([]);
    setGameState(next);
  };

  const handleDeclare = (declaration: Declaration) => {
    const next = dispatchAction(gameState, {
      type: 'DECLARE',
      player: 0,
      declaration,
    });
    setGameState(next);
  };

  const handleClaimRest = () => {
    const check = verifyClaimRest(gameState);
    if (!check.allowed) {
      setInfoBanner(check.reason);
      return;
    }
    const next = dispatchAction(gameState, { type: 'CLAIM_REST', player: 0 });
    setGameState(next);
  };

  const handleConcede = () => {
    const next = dispatchAction(gameState, { type: 'CONCEDE', player: 0 });
    setGameState(next);
  };

  const handleNextRound = () => {
    const nextDealer = ((gameState.dealer + 1) % 3) as PlayerIndex;
    setSelectedDiscards([]);
    setExplanation(null);
    setInfoBanner(null);
    setPausedTrick(null);
    setShowLastTrick(false);
    setGameState(createInitialGameState(nextDealer, Date.now()));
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
    gameState.declarer === 0
      ? [...gameState.hands[0], ...(gameState.pickedUpSkat ? gameState.skat : [])]
      : [];

  return (
    <div className="h-dvh w-full felt-table wood-rim flex flex-col justify-between overflow-hidden text-stone-100">
      <header className="flex items-center justify-between gap-2 px-3 py-2 bg-stone-950/65 border-b border-white/10 backdrop-blur-xs z-30">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-black text-amber-400 tracking-tight text-base sm:text-lg">
            Kneipe
          </span>
          {gameState.declaration && (
            <span
              data-testid="active-game-badge"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-semibold truncate"
            >
              {gameState.declaration.gameType !== 'grand' &&
                gameState.declaration.gameType !== 'null' &&
                theme.renderSuitIcon(gameState.declaration.gameType, 'w-3.5 h-3.5')}
              {formatDeclarationName(gameState.declaration)}
              {gameState.declarer !== null && ` (${PLAYER_NAMES[gameState.declarer]})`}
            </span>
          )}
          {gameState.phase === 'TRICK_PLAY' && (
            <span className="hidden sm:inline text-xs text-stone-400">
              Stich {Math.min(10, gameState.completedTricks.length + 1)}/10
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {canInspectLastTrick && (
            <button
              type="button"
              data-testid="btn-last-trick"
              onClick={() => setShowLastTrick((v) => !v)}
              className="px-2.5 py-1 rounded-lg bg-stone-800/90 hover:bg-stone-700 text-xs font-medium border border-white/10 cursor-pointer"
            >
              Letzter Stich
            </button>
          )}
          {gameState.phase === 'TRICK_PLAY' && gameState.declarer === 0 && !pausedTrick && (
            <>
              <button
                type="button"
                data-testid="btn-claim-rest"
                onClick={handleClaimRest}
                className="px-2.5 py-1 rounded-lg bg-emerald-800/80 hover:bg-emerald-700 text-xs font-medium border border-emerald-500/30 cursor-pointer"
              >
                Rest
              </button>
              <button
                type="button"
                data-testid="btn-concede"
                onClick={handleConcede}
                className="px-2.5 py-1 rounded-lg bg-rose-900/70 hover:bg-rose-800 text-xs font-medium border border-rose-500/30 cursor-pointer"
              >
                Aufgeben
              </button>
            </>
          )}
          <button
            type="button"
            data-testid="btn-scoresheet"
            onClick={() => setShowScoreSheet(true)}
            className="px-2.5 py-1 rounded-lg bg-stone-800/90 hover:bg-stone-700 text-xs font-medium border border-white/10 cursor-pointer"
          >
            Liste ({totals[0]})
          </button>
          <button
            type="button"
            data-testid="btn-settings"
            onClick={() => setShowSettings(true)}
            className="px-2.5 py-1 rounded-lg bg-stone-800/90 hover:bg-stone-700 text-xs font-medium border border-white/10 cursor-pointer"
            aria-label="Einstellungen"
          >
            ⚙
          </button>
        </div>
      </header>

      <div className="flex items-start justify-between px-3 sm:px-6 pt-2 gap-2">
        {([1, 2] as const).map((p) => {
          const isTurn = activePlayer === p && !pausedTrick;
          const isDeclarer = gameState.declarer === p;
          const role = SEAT_ROLE_NAMES[getSeatRole(p, gameState.dealer)];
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
                    {PLAYER_NAMES[p]}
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
                  <span className="hidden sm:inline">· {AI_DIFFICULTY_LABELS[diff]}</span>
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
                  {PLAYER_NAMES[lastCompletedTrick.winner!]}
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
                  <span className="text-[10px] text-stone-400">{PLAYER_NAMES[p.player]}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {gameState.phase === 'BIDDING' && (
          <BiddingPanel
            bidding={gameState.bidding}
            dealer={gameState.dealer}
            playerNames={PLAYER_NAMES}
            isHumanTurn={activePlayer === 0}
            onBid={(val) =>
              setGameState((s) => dispatchAction(s, { type: 'BID', player: 0, value: val }))
            }
            onHold={() =>
              setGameState((s) => dispatchAction(s, { type: 'HOLD', player: 0 }))
            }
            onPass={() =>
              setGameState((s) => dispatchAction(s, { type: 'PASS', player: 0 }))
            }
          />
        )}

        {gameState.phase === 'SKAT_DECISION' && gameState.declarer === 0 && (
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
                onClick={() =>
                  setGameState((s) => dispatchAction(s, { type: 'PICK_UP_SKAT', player: 0 }))
                }
                className="flex-1 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-sm cursor-pointer transition"
              >
                Skat aufnehmen
              </button>
              <button
                type="button"
                data-testid="btn-play-hand"
                onClick={() =>
                  setGameState((s) => dispatchAction(s, { type: 'PLAY_HAND', player: 0 }))
                }
                className="flex-1 py-2.5 px-4 rounded-xl bg-stone-700 hover:bg-stone-600 text-stone-100 font-semibold text-sm cursor-pointer transition"
              >
                Hand spielen
              </button>
            </div>
          </div>
        )}

        {gameState.phase === 'DISCARDING' && gameState.declarer === 0 && (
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

        {gameState.phase === 'DECLARATION' && gameState.declarer === 0 && (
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
          gameState.declarer !== 0 &&
          gameState.declarer !== null && (
            <div className="px-5 py-3 rounded-xl bg-stone-950/80 border border-white/10 text-sm text-amber-200 animate-pulse">
              {PLAYER_NAMES[gameState.declarer]} schaut in den Skat und wählt das Spiel …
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
                  {activePlayer === 0
                    ? 'Du spielst aus — wähle eine Karte!'
                    : `${PLAYER_NAMES[activePlayer!]} spielt aus …`}
                </div>
              ) : (
                displayedTrick.plays.map((play, idx) => (
                  <div
                    key={`${displayedTrick.index}-${play.card.id}`}
                    data-testid={`thrown-card-${play.player}`}
                    style={getThrowStyle(play.player, play.card.id, displayedTrick.index, idx)}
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
                      {PLAYER_NAMES[play.player]}
                    </span>
                  </div>
                ))
              )}
            </div>
            {pausedTrick && pausedTrick.winner !== undefined && (
              <div className="text-xs font-semibold text-amber-300 bg-stone-950/75 px-3 py-1 rounded-full z-30">
                Stich geht an {PLAYER_NAMES[pausedTrick.winner]} ({pausedTrick.points} Augen)
              </div>
            )}
          </div>
        )}

        {(gameState.phase === 'SCORING' || gameState.phase === 'PASSED_OUT') && !pausedTrick && (
          <ScoringModal
            result={gameState.result}
            passedOut={gameState.phase === 'PASSED_OUT'}
            skat={gameState.skat}
            playerNames={PLAYER_NAMES}
            theme={theme}
            onNextRound={handleNextRound}
          />
        )}
      </main>

      <footer className="w-full px-2 sm:px-4 pb-3 pt-1 bg-gradient-to-t from-black/60 to-transparent">
        <div className="flex items-center justify-between max-w-3xl mx-auto px-2 mb-1.5 text-[11px] text-stone-300">
          <div className="flex items-center gap-2">
            <span className="font-bold text-white">Du</span>
            <span className="px-1.5 py-0.5 rounded bg-stone-800/80 text-stone-300">
              {SEAT_ROLE_NAMES[getSeatRole(0, gameState.dealer)]}
            </span>
            {gameState.declarer === 0 && (
              <span className="px-1.5 py-0.5 rounded bg-amber-500 text-stone-950 font-bold">
                Alleinspieler
              </span>
            )}
          </div>
          {gameState.phase === 'TRICK_PLAY' && activePlayer === 0 && !pausedTrick && (
            <span className="text-amber-300 font-semibold animate-pulse">
              Du bist am Zug
            </span>
          )}
        </div>

        <div
          data-testid="player-hand"
          className="w-full overflow-x-auto pt-4 pb-1 px-2"
        >
          <div className="flex items-end -space-x-4 sm:-space-x-3 mx-auto w-max">
            {gameState.hands[0].map((card) => {
              const isDiscardPhase =
                gameState.phase === 'DISCARDING' && gameState.declarer === 0;
              const isTrickTurn =
                gameState.phase === 'TRICK_PLAY' &&
                activePlayer === 0 &&
                pausedTrick === null;
              const isLegal = legalCardIds.has(card.id);
              const isSelected = selectedDiscards.includes(card.id);

              const dimmed =
                isTrickTurn && settings.highlightLegalCards && !isLegal;
              const highlighted =
                isTrickTurn && settings.highlightLegalCards && isLegal;

              return (
                <CardButton
                  key={card.id}
                  card={card}
                  theme={theme}
                  size="md"
                  selected={isSelected}
                  dimmed={dimmed}
                  highlighted={highlighted}
                  playableState={isTrickTurn ? (isLegal ? 'true' : 'false') : 'idle'}
                  onClick={
                    isDiscardPhase || isTrickTurn
                      ? () => handleHumanCardClick(card)
                      : undefined
                  }
                />
              );
            })}
          </div>
        </div>
      </footer>

      {showScoreSheet && (
        <ScoreSheetModal
          entries={scores}
          playerNames={PLAYER_NAMES}
          onClose={() => setShowScoreSheet(false)}
          onReset={() => {
            setScores([]);
            saveScoreSheet([]);
          }}
        />
      )}

      {showSettings && (
        <SettingsModal
          settings={settings}
          onChange={updateSettings}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}
