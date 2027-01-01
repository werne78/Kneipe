import { useCallback, useEffect, useMemo, useState } from 'react';
import { SUIT_NAMES } from '../../engine/deck';
import type { Card, Suit } from '../../engine/types';
import { decideSchafkopfAIAction } from '../../games/schafkopf/ai';
import {
  createInitialSchafkopfState,
  dispatchSchafkopfAction,
  getActiveSchafkopfPlayer,
} from '../../games/schafkopf/engine';
import {
  explainSchafkopfIllegalMove,
  formatSchafkopfCall,
  getCallableSuits,
  getSchafkopfLegalCards,
} from '../../games/schafkopf/rules';
import type {
  FourPlayerIndex,
  SchafkopfAction,
  SchafkopfGameType,
  SchafkopfState,
  SchafkopfTrick,
} from '../../games/schafkopf/types';
import type { OnlineRoomController } from '../../net/useOnlineRoom';
import type { AppSettings } from '../../storage/localStore';
import type { CardTheme } from '../../themes/types';
import { getThrowStyle } from '../utils/throwAnimation';
import { CardButton } from './CardButton';
import { HandFan } from './HandFan';

const DEFAULT_PLAYERS: readonly [string, string, string, string] = ['Du', 'Anna', 'Bernd', 'Clara'];

interface SchafkopfTableProps {
  theme: CardTheme;
  settings: AppSettings;
  onlineRoom?: OnlineRoomController;
  onBackToHome: () => void;
  onOpenRules: () => void;
  onOpenOnlineLobby?: () => void;
  onOpenSettings: () => void;
}

export function SchafkopfTable({
  theme,
  settings,
  onlineRoom,
  onBackToHome,
  onOpenRules,
  onOpenOnlineLobby,
  onOpenSettings,
}: SchafkopfTableProps) {
  const session = onlineRoom?.session?.game === 'schafkopf' ? onlineRoom.session : null;
  const isOnline = session !== null;
  const isHost = !isOnline || session.role === 'host';
  const mySeat = (isOnline ? session.mySeat : 0) as FourPlayerIndex;

  const players: readonly [string, string, string, string] = useMemo(() => {
    if (!session || session.seats.length < 4) return DEFAULT_PLAYERS;
    return [
      session.seats[0]?.name ?? DEFAULT_PLAYERS[0],
      session.seats[1]?.name ?? DEFAULT_PLAYERS[1],
      session.seats[2]?.name ?? DEFAULT_PLAYERS[2],
      session.seats[3]?.name ?? DEFAULT_PLAYERS[3],
    ];
  }, [session]);

  const [state, setState] = useState<SchafkopfState>(() =>
    session?.snapshot ? (session.snapshot as SchafkopfState) : createInitialSchafkopfState(0, Date.now()),
  );
  const [totals, setTotals] = useState<[number, number, number, number]>([0, 0, 0, 0]);
  const [pausedTrick, setPausedTrick] = useState<SchafkopfTrick | null>(null);
  const [explanation, setExplanation] = useState<{
    title: string;
    summary: string;
    detail: string;
  } | null>(null);
  const [recordedSeed, setRecordedSeed] = useState<number | null>(null);

  const activePlayer = getActiveSchafkopfPlayer(state);

  useEffect(() => {
    if (isOnline && isHost && onlineRoom && session && !session.snapshot) {
      onlineRoom.hostPublishState(state);
    }
  }, [isOnline, isHost, onlineRoom, session, state]);

  useEffect(() => {
    if (!isOnline || !onlineRoom) return;
    if (isHost) {
      onlineRoom.onRemoteAction((rawAction, fromSeat) => {
        const action = rawAction as SchafkopfAction;
        const actor = action.type === 'MAKE_CALL' ? action.call.player : action.player;
        if (actor !== fromSeat) return;
        setState((curr) => {
          try {
            const next = dispatchSchafkopfAction(curr, action);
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
        const next = rawState as SchafkopfState;
        setState((curr) => {
          if (next.completedTricks.length > curr.completedTricks.length) {
            setPausedTrick(next.completedTricks[next.completedTricks.length - 1]);
          }
          return next;
        });
      });
    }
  }, [isOnline, isHost, onlineRoom]);

  const submitAction = useCallback(
    (action: SchafkopfAction) => {
      setExplanation(null);
      if (isOnline && !isHost && onlineRoom) {
        onlineRoom.guestSendAction(action);
        return;
      }
      setState((curr) => {
        const next = dispatchSchafkopfAction(curr, action);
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

  useEffect(() => {
    if (state.phase === 'SCORING' && state.result && recordedSeed !== state.seed) {
      setRecordedSeed(state.seed);
      const d = state.result.deltas;
      setTotals((prev) => [prev[0] + d[0], prev[1] + d[1], prev[2] + d[2], prev[3] + d[3]]);
    }
  }, [state, recordedSeed]);

  useEffect(() => {
    if (!pausedTrick) return;
    const isFinal = state.phase === 'SCORING';
    const pauseMs = isFinal
      ? Math.max(1100, settings.aiDelayMs + 750)
      : Math.max(250, Math.min(950, settings.aiDelayMs + 350));
    const timer = window.setTimeout(() => setPausedTrick(null), pauseMs);
    return () => window.clearTimeout(timer);
  }, [pausedTrick, settings.aiDelayMs, state.phase]);

  useEffect(() => {
    if (pausedTrick) return;
    if (activePlayer === null || !isHost) return;

    const isAISeat = isOnline
      ? Boolean(session?.seats[activePlayer]?.isAI)
      : activePlayer !== 0;
    if (!isAISeat) return;

    const diff = activePlayer === 1 ? settings.leftAIDifficulty : settings.rightAIDifficulty;
    const timer = window.setTimeout(() => {
      setState((curr) => {
        const act = getActiveSchafkopfPlayer(curr);
        if (act === null) return curr;
        const action = decideSchafkopfAIAction(
          curr,
          act,
          diff,
          curr.seed + curr.completedTricks.length * 41 + act * 7,
        );
        const next = dispatchSchafkopfAction(curr, action);
        if (next.completedTricks.length > curr.completedTricks.length) {
          setPausedTrick(next.completedTricks[next.completedTricks.length - 1]);
        }
        if (isOnline && onlineRoom) {
          onlineRoom.hostPublishState(next);
        }
        return next;
      });
    }, settings.aiDelayMs);

    return () => window.clearTimeout(timer);
  }, [
    activePlayer,
    pausedTrick,
    settings.aiDelayMs,
    settings.leftAIDifficulty,
    settings.rightAIDifficulty,
    isHost,
    isOnline,
    session,
    onlineRoom,
  ]);

  const legalIds = useMemo(() => {
    if (
      state.phase !== 'TRICK_PLAY' ||
      activePlayer !== mySeat ||
      pausedTrick !== null ||
      !state.call
    ) {
      return new Set<string>();
    }
    const legal = getSchafkopfLegalCards(
      state.hands[mySeat],
      state.currentTrick,
      state.call,
      mySeat,
      state.partner,
    );
    return new Set(legal.map((c) => c.id));
  }, [state, activePlayer, mySeat, pausedTrick]);

  const callableSuits = useMemo(() => getCallableSuits(state.hands[mySeat]), [state.hands, mySeat]);

  const handleCardClick = useCallback(
    (card: Card) => {
      if (pausedTrick || state.phase !== 'TRICK_PLAY' || activePlayer !== mySeat || !state.call) return;
      const exp = explainSchafkopfIllegalMove(
        card,
        state.hands[mySeat],
        state.currentTrick,
        state.call,
        mySeat,
        state.partner,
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
    },
    [pausedTrick, state, activePlayer, mySeat, submitAction],
  );

  const handleCall = (gameType: SchafkopfGameType, calledSuit?: Exclude<Suit, 'herz'>) => {
    submitAction({
      type: 'MAKE_CALL',
      call: { player: mySeat, gameType, calledSuit },
    });
  };

  const handleNextRound = () => {
    if (isOnline && !isHost) return;
    const nextDealer = ((state.dealer + 1) % 4) as FourPlayerIndex;
    const fresh = createInitialSchafkopfState(nextDealer, Date.now());
    setPausedTrick(null);
    setExplanation(null);
    setState(fresh);
    if (isOnline && onlineRoom) {
      onlineRoom.hostPublishState(fresh);
    }
  };

  const displayedTrick = pausedTrick ?? state.currentTrick;
  const opponentSeats: readonly [FourPlayerIndex, FourPlayerIndex, FourPlayerIndex] = [
    ((mySeat + 1) % 4) as FourPlayerIndex,
    ((mySeat + 2) % 4) as FourPlayerIndex,
    ((mySeat + 3) % 4) as FourPlayerIndex,
  ];

  return (
    <div
      data-testid="schafkopf-table"
      className="h-full w-full felt-table wood-rim flex flex-col justify-between overflow-hidden text-stone-100"
    >
      <header className="flex items-center justify-between gap-2 px-3 py-2 bg-stone-950/65 border-b border-white/10 z-30">
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="btn-back-home"
            onClick={onBackToHome}
            className="px-2 py-1 rounded-lg bg-stone-800/90 hover:bg-stone-700 text-xs font-semibold border border-white/10 cursor-pointer"
          >
            ← Menü
          </button>
          <span className="font-black text-amber-400 text-sm sm:text-base">Schafkopf</span>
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
            >
              {onlineRoom?.health === 'connected' ? '●' : '◌'} {session.roomCode}
            </button>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-xs text-stone-300 px-2 py-1 rounded-lg bg-stone-900/70">
            Punkte: <strong className="text-amber-300">{totals[mySeat]}</strong>
          </span>
          <button
            type="button"
            onClick={onOpenRules}
            className="px-2.5 py-1 rounded-lg bg-stone-800/90 hover:bg-stone-700 text-xs font-bold border border-white/10 cursor-pointer"
            title="Schafkopf-Regeln"
          >
            ?
          </button>
          <button
            type="button"
            data-testid="btn-settings"
            onClick={onOpenSettings}
            className="px-2.5 py-1 rounded-lg bg-stone-800/90 hover:bg-stone-700 text-xs font-medium border border-white/10 cursor-pointer"
          >
            ⚙
          </button>
        </div>
      </header>

      {state.call && (
        <div className="w-full px-3 py-1.5 bg-stone-950/50 border-b border-amber-500/25 flex items-center justify-center flex-wrap gap-x-3 gap-y-0.5 text-xs z-20">
          <span className="font-bold text-amber-300">{formatSchafkopfCall(state.call)}</span>
          <span className="text-stone-300">
            Spieler: <strong className="text-white">{players[state.call.player]}</strong>
          </span>
          {(state.phase === 'TRICK_PLAY' || pausedTrick !== null) && (
            <span className="text-stone-400">
              Stich <strong className="text-stone-200">{Math.min(8, state.completedTricks.length + (pausedTrick ? 0 : 1))}/8</strong>
            </span>
          )}
        </div>
      )}

      <div className="flex items-center justify-between px-3 sm:px-6 pt-2 gap-2">
        {opponentSeats.map((p) => {
          const isTurn = activePlayer === p && !pausedTrick;
          const isCaller = state.call?.player === p;
          const isRevealedPartner = state.partnerRevealed && state.partner === p;
          return (
            <div
              key={p}
              className={`px-2.5 py-1.5 rounded-xl bg-stone-950/60 border text-xs transition ${
                isTurn ? 'border-amber-400 shadow-lg shadow-amber-500/15' : 'border-white/10'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <span className="font-bold">{players[p]}</span>
                {isCaller && (
                  <span className="text-[10px] px-1.5 rounded bg-amber-500 text-stone-950 font-bold">
                    Spieler
                  </span>
                )}
                {isRevealedPartner && (
                  <span className="text-[10px] px-1.5 rounded bg-emerald-500 text-stone-950 font-bold">
                    Partner
                  </span>
                )}
              </div>
              <div className="text-[10px] text-stone-400">
                {state.hands[p].length} K. · {totals[p]} Pkt.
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
            className="absolute top-1 left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-md rounded-xl bg-stone-950/95 border border-amber-400/70 p-3 shadow-2xl flex items-start justify-between gap-2"
          >
            <div>
              <div className="text-xs font-bold text-amber-300 uppercase">
                Regel-Hinweis: {explanation.title}
              </div>
              <div className="text-xs sm:text-sm font-semibold text-white mt-0.5">
                {explanation.summary}
              </div>
              <p className="text-xs text-stone-300 mt-1">{explanation.detail}</p>
            </div>
            <button
              type="button"
              onClick={() => setExplanation(null)}
              className="text-stone-400 hover:text-white text-xs cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {state.phase === 'CALLING' && (
          <div className="w-full max-w-md rounded-2xl bg-stone-950/90 border border-amber-500/40 p-4 shadow-2xl text-center">
            <h2 className="text-base sm:text-lg font-bold text-amber-300 mb-1">
              Spielansage (Schafkopf)
            </h2>
            {activePlayer === mySeat ? (
              <div className="space-y-3 mt-2">
                {callableSuits.length > 0 && (
                  <div>
                    <div className="text-xs text-stone-400 mb-1.5">Sauspiel (Rufsau wählen):</div>
                    <div className="flex gap-2 justify-center flex-wrap">
                      {callableSuits.map((suit) => (
                        <button
                          key={suit}
                          type="button"
                          onClick={() => handleCall('sauspiel', suit)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs cursor-pointer transition"
                        >
                          {theme.renderSuitIcon(suit, 'w-4 h-4')}
                          {SUIT_NAMES[suit]}-Sau
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex gap-2 justify-center flex-wrap">
                  <button
                    type="button"
                    onClick={() => handleCall('wenz')}
                    className="px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-xs cursor-pointer"
                  >
                    Wenz
                  </button>
                  {(['eichel', 'gruen', 'herz', 'schellen'] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => handleCall(`solo-${s}` as SchafkopfGameType)}
                      className="px-2.5 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-100 font-semibold text-xs border border-white/10 cursor-pointer"
                    >
                      {SUIT_NAMES[s]}-Solo
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  data-testid="schafkopf-pass"
                  onClick={() => submitAction({ type: 'PASS_CALL', player: mySeat })}
                  className="w-full py-2 rounded-xl bg-stone-700 hover:bg-stone-600 text-stone-100 font-semibold text-sm cursor-pointer"
                >
                  Weiter (nicht spielen)
                </button>
              </div>
            ) : (
              <p className="text-xs text-amber-200 animate-pulse py-3">
                {players[activePlayer!]} überlegt …
              </p>
            )}
          </div>
        )}

        {(state.phase === 'TRICK_PLAY' || pausedTrick !== null) && displayedTrick && (
          <div className="flex flex-col items-center justify-center gap-2 w-full">
            <div className="relative w-72 h-48 sm:w-84 sm:h-56 flex items-center justify-center">
              {displayedTrick.plays.length === 0 ? (
                <div className="text-xs sm:text-sm text-emerald-200/70 border border-dashed border-emerald-400/30 rounded-2xl px-6 py-8 text-center">
                  {activePlayer === mySeat
                    ? 'Du spielst aus — wähle eine Karte!'
                    : `${players[activePlayer!]} spielt aus …`}
                </div>
              ) : (
                displayedTrick.plays.map((play, idx) => {
                  const relPlayer = (play.player - mySeat + 4) % 4;
                  return (
                    <div
                      key={`${displayedTrick.index}-${play.card.id}`}
                      style={getThrowStyle(relPlayer, 4, play.card.id, displayedTrick.index, idx)}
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
                        {players[play.player]}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
            {pausedTrick && pausedTrick.winner !== undefined && (
              <div className="text-xs font-semibold text-amber-300 bg-stone-950/75 px-3 py-1 rounded-full z-30">
                Stich geht an {players[pausedTrick.winner]} ({pausedTrick.points} Augen)
              </div>
            )}
          </div>
        )}

        {(state.phase === 'PASSED_OUT' || state.phase === 'SCORING') && !pausedTrick && (
          <div
            data-testid="schafkopf-scoring"
            className="w-full max-w-md rounded-2xl bg-stone-950/95 border border-amber-500/40 p-5 shadow-2xl text-center space-y-3"
          >
            {state.phase === 'PASSED_OUT' || !state.result ? (
              <>
                <h2 className="text-xl font-bold text-amber-300">Zusammengeworfen</h2>
                <p className="text-sm text-stone-300">
                  Alle vier Spieler haben „Weiter" gesagt — es wird neu gegeben.
                </p>
              </>
            ) : (
              <>
                <h2
                  className={`text-xl font-black ${
                    state.result.declarerWon ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {formatSchafkopfCall(state.result.call)}{' '}
                  {state.result.declarerWon ? 'gewonnen!' : 'verloren'}
                </h2>
                <p className="text-xs text-stone-300">
                  Spielerteam:{' '}
                  <strong className="text-amber-200">
                    {state.result.declarerTeam.map((p) => players[p]).join(' & ')}
                  </strong>
                </p>
                <div className="rounded-xl bg-stone-900 border border-stone-800 p-3 text-xs space-y-1 text-left">
                  <div className="flex justify-between">
                    <span className="text-stone-400">Augen (Spieler : Gegner)</span>
                    <span className="font-bold">
                      {state.result.declarerPoints} : {state.result.opponentPoints}
                    </span>
                  </div>
                  {state.result.schneider && (
                    <div className="flex justify-between">
                      <span className="text-stone-400">Schneider</span>
                      <span className="text-amber-300 font-semibold">+10</span>
                    </div>
                  )}
                  {state.result.schwarz && (
                    <div className="flex justify-between">
                      <span className="text-stone-400">Schwarz</span>
                      <span className="text-amber-300 font-semibold">+10</span>
                    </div>
                  )}
                  {state.result.laufende > 0 && (
                    <div className="flex justify-between">
                      <span className="text-stone-400">Laufende ({state.result.laufende})</span>
                      <span className="text-amber-300 font-semibold">
                        +{state.result.laufende * 10}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-stone-800 pt-1.5 mt-1">
                    <span className="text-stone-300 font-semibold">Dein Ergebnis</span>
                    <span
                      className={`font-bold ${
                        state.result.deltas[mySeat] >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {state.result.deltas[mySeat] > 0
                        ? `+${state.result.deltas[mySeat]}`
                        : state.result.deltas[mySeat]}{' '}
                      Punkte
                    </span>
                  </div>
                </div>
              </>
            )}
            {isHost ? (
              <button
                type="button"
                onClick={handleNextRound}
                className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-sm cursor-pointer"
              >
                Nächstes Spiel
              </button>
            ) : (
              <div className="text-xs text-stone-400 py-1">
                Warte auf Gastgeber für die nächste Runde …
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="w-full px-2 sm:px-4 pb-3 pt-1 bg-gradient-to-t from-black/60 to-transparent">
        <div className="flex items-center justify-between max-w-3xl mx-auto px-2 mb-1 text-[11px] text-stone-300">
          <div className="flex items-center gap-2">
            <span className="font-bold text-white">{players[mySeat]}</span>
            {state.call?.player === mySeat && (
              <span className="px-1.5 py-0.5 rounded bg-amber-500 text-stone-950 font-bold">
                Spieler
              </span>
            )}
            {state.partner === mySeat && state.call?.gameType === 'sauspiel' && (
              <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-stone-950 font-bold">
                Partner (Rufsau)
              </span>
            )}
          </div>
          {state.phase === 'TRICK_PLAY' && activePlayer === mySeat && !pausedTrick && (
            <span className="text-amber-300 font-semibold animate-pulse">Du bist am Zug</span>
          )}
        </div>

        <HandFan
          theme={theme}
          items={state.hands[mySeat].map((card) => {
            const isTurn =
              state.phase === 'TRICK_PLAY' && activePlayer === mySeat && pausedTrick === null;
            const isLegal = legalIds.has(card.id);
            return {
              key: card.id,
              card,
              dimmed: isTurn && settings.highlightLegalCards && !isLegal,
              highlighted: isTurn && settings.highlightLegalCards && isLegal,
              playableState: isTurn ? (isLegal ? 'true' : 'false') : 'idle',
              onClick: isTurn ? () => handleCardClick(card) : undefined,
            };
          })}
        />
      </footer>
    </div>
  );
}
