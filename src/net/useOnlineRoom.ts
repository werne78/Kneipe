import { useCallback, useEffect, useRef, useState } from 'react';
import type { GameModeId } from '../ui/components/RulesWizardModal';
import {
  getOrCreatePlayerToken,
  loadOnlineSessions,
  savePlayerName,
  upsertOnlineSession,
} from './sessionStore';
import { filterStateForSeat } from './stateFilter';
import { joinP2PRoom, type RoomTransportHandle } from './transport';
import {
  generateRoomCode,
  normalizeRoomCode,
  type ConnectionHealth,
  type NetEnvelope,
  type OnlineSeat,
  type OnlineSessionRecord,
} from './types';

const AI_FALLBACK_NAMES = ['Du', 'Anna', 'Bernd', 'Clara'];

function buildInitialSeats(game: GameModeId, hostName: string, hostToken: string): OnlineSeat[] {
  const count = game === 'skat' ? 3 : 4;
  return Array.from({ length: count }, (_, idx) =>
    idx === 0
      ? {
          index: 0,
          name: hostName,
          isAI: false,
          playerToken: hostToken,
          peerId: 'host',
          connected: true,
          pingMs: 0,
          checkOk: true,
        }
      : {
          index: idx,
          name: `${AI_FALLBACK_NAMES[idx]} (KI)`,
          isAI: true,
          playerToken: null,
          peerId: null,
          connected: false,
          pingMs: null,
          checkOk: false,
        },
  );
}

export interface OnlineRoomController {
  readonly session: OnlineSessionRecord | null;
  readonly health: ConnectionHealth;
  readonly checkInProgress: boolean;
  readonly checkStatusText: string | null;
  readonly allHumansChecked: boolean;
  readonly lastError: string | null;
  readonly savedSessions: readonly OnlineSessionRecord[];
  createRoom: (game: GameModeId, myName: string) => Promise<OnlineSessionRecord>;
  joinRoom: (roomCode: string, game: GameModeId, myName: string) => Promise<void>;
  resumeSession: (record: OnlineSessionRecord) => Promise<void>;
  disconnectRoom: () => void;
  runConnectionCheck: () => Promise<boolean>;
  markStarted: (initialState: unknown) => void;
  hostPublishState: (fullState: unknown) => void;
  guestSendAction: (action: unknown) => void;
  onRemoteAction: (handler: (action: unknown, fromSeat: number) => void) => void;
  onStateSync: (handler: (filteredState: unknown) => void) => void;
  refreshSavedSessions: () => void;
}

export function useOnlineRoom(): OnlineRoomController {
  const [savedSessions, setSavedSessions] = useState<OnlineSessionRecord[]>(() =>
    loadOnlineSessions(),
  );
  const [session, setSession] = useState<OnlineSessionRecord | null>(null);
  const [health, setHealth] = useState<ConnectionHealth>('offline');
  const [checkInProgress, setCheckInProgress] = useState(false);
  const [checkStatusText, setCheckStatusText] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);

  const transportRef = useRef<RoomTransportHandle | null>(null);
  const sessionRef = useRef<OnlineSessionRecord | null>(null);
  const hostPeerIdRef = useRef<string | null>(null);
  const remoteActionHandlerRef = useRef<((action: unknown, fromSeat: number) => void) | null>(
    null,
  );
  const stateSyncHandlerRef = useRef<((filteredState: unknown) => void) | null>(null);
  const pendingPingsRef = useRef<
    Map<string, { peerId: string; seatIndex: number; resolve: (ms: number | null) => void }>
  >(new Map());
  const reconnectTimerRef = useRef<number | null>(null);

  const syncSession = useCallback((next: OnlineSessionRecord) => {
    sessionRef.current = next;
    setSession(next);
    const updatedList = upsertOnlineSession(next);
    setSavedSessions(updatedList);
  }, []);

  const refreshSavedSessions = useCallback(() => {
    setSavedSessions(loadOnlineSessions());
  }, []);

  const broadcastLobby = useCallback((sess: OnlineSessionRecord) => {
    const transport = transportRef.current;
    if (!transport || sess.role !== 'host') return;
    for (const seat of sess.seats) {
      if (!seat.isAI && seat.index !== 0 && seat.peerId && seat.connected) {
        transport.sendTo(seat.peerId, {
          kind: 'LOBBY_SYNC',
          game: sess.game,
          started: sess.started,
          seats: sess.seats,
          yourSeat: seat.index,
        });
      }
    }
  }, []);

  const sendFilteredStateToAll = useCallback((sess: OnlineSessionRecord, fullState: unknown) => {
    const transport = transportRef.current;
    if (!transport || sess.role !== 'host') return;
    for (const seat of sess.seats) {
      if (!seat.isAI && seat.index !== 0 && seat.peerId && seat.connected) {
        const filtered = filterStateForSeat(sess.game, fullState, seat.index);
        transport.sendTo(seat.peerId, {
          kind: 'STATE_SYNC',
          game: sess.game,
          yourSeat: seat.index,
          seats: sess.seats,
          state: filtered,
        });
      }
    }
  }, []);

  const handleEnvelope = useCallback(
    (env: NetEnvelope, peerId: string) => {
      const curr = sessionRef.current;
      const transport = transportRef.current;
      if (!curr || !transport) return;

      if (env.kind === 'PING') {
        transport.sendTo(peerId, {
          kind: 'PONG',
          probeId: env.probeId,
          sentAt: env.sentAt,
        });
        return;
      }

      if (env.kind === 'PONG') {
        const pending = pendingPingsRef.current.get(env.probeId);
        if (pending) {
          pendingPingsRef.current.delete(env.probeId);
          const rtt = Math.max(1, Math.round(Date.now() - env.sentAt));
          pending.resolve(rtt);
        }
        return;
      }

      if (curr.role === 'host') {
        if (env.kind === 'HELLO') {
          if (env.game !== curr.game) {
            transport.sendTo(peerId, {
              kind: 'REJECT',
              reason: `Dieser Raum ist für ${curr.game}, nicht für ${env.game}.`,
            });
            return;
          }

          const seats = [...curr.seats];
          let targetIdx = seats.findIndex(
            (s) => s.index !== 0 && !s.isAI && s.playerToken === env.playerToken,
          );

          if (targetIdx === -1) {
            targetIdx = seats.findIndex((s) => s.isAI);
          }

          if (targetIdx === -1) {
            transport.sendTo(peerId, {
              kind: 'REJECT',
              reason: 'Der Tisch ist bereits voll besetzt.',
            });
            return;
          }

          seats[targetIdx] = {
            index: targetIdx,
            name: env.name || `Spieler ${targetIdx + 1}`,
            isAI: false,
            playerToken: env.playerToken,
            peerId,
            connected: true,
            pingMs: seats[targetIdx].pingMs,
            checkOk: curr.started ? true : false,
          };

          const updated: OnlineSessionRecord = { ...curr, seats };
          syncSession(updated);
          setHealth('connected');

          if (updated.started && updated.snapshot) {
            const filtered = filterStateForSeat(updated.game, updated.snapshot, targetIdx);
            transport.sendTo(peerId, {
              kind: 'STATE_SYNC',
              game: updated.game,
              yourSeat: targetIdx,
              seats: updated.seats,
              state: filtered,
            });
          } else {
            broadcastLobby(updated);
          }
          return;
        }

        if (env.kind === 'ACTION') {
          const seat = curr.seats.find(
            (s) => !s.isAI && s.playerToken === env.playerToken,
          );
          if (!seat) return;
          remoteActionHandlerRef.current?.(env.action, seat.index);
          return;
        }
        return;
      }

      if (env.kind === 'LOBBY_SYNC') {
        hostPeerIdRef.current = peerId;
        setHealth('connected');
        setLastError(null);
        const updated: OnlineSessionRecord = {
          ...curr,
          game: env.game,
          started: env.started,
          seats: env.seats,
          mySeat: env.yourSeat,
        };
        syncSession(updated);
        return;
      }

      if (env.kind === 'STATE_SYNC') {
        hostPeerIdRef.current = peerId;
        setHealth('connected');
        setLastError(null);
        const updated: OnlineSessionRecord = {
          ...curr,
          game: env.game,
          started: true,
          seats: env.seats,
          mySeat: env.yourSeat,
          snapshot: env.state,
        };
        syncSession(updated);
        stateSyncHandlerRef.current?.(env.state);
        return;
      }

      if (env.kind === 'REJECT') {
        setLastError(env.reason);
      }
    },
    [broadcastLobby, syncSession],
  );

  const connectTransport = useCallback(
    async (record: OnlineSessionRecord) => {
      transportRef.current?.leave();
      transportRef.current = null;
      hostPeerIdRef.current = null;
      setHealth('connecting');
      setLastError(null);

      const handle = await joinP2PRoom(record.roomCode, {
        onPeerJoin: (peerId) => {
          const curr = sessionRef.current;
          if (!curr) return;
          if (curr.role === 'guest') {
            handle.sendTo(peerId, {
              kind: 'HELLO',
              playerToken: curr.playerToken,
              name: curr.myName,
              game: curr.game,
            });
          }
        },
        onPeerLeave: (peerId) => {
          const curr = sessionRef.current;
          if (!curr) return;
          if (curr.role === 'host') {
            const seats = curr.seats.map((s) =>
              s.peerId === peerId ? { ...s, connected: false, checkOk: false } : s,
            );
            const updated: OnlineSessionRecord = { ...curr, seats };
            syncSession(updated);
            broadcastLobby(updated);
          } else if (hostPeerIdRef.current === peerId) {
            hostPeerIdRef.current = null;
            setHealth('reconnecting');
          }
        },
        onMessage: (env, peerId) => handleEnvelope(env, peerId),
      });

      transportRef.current = handle;

      if (record.role === 'host') {
        setHealth('connected');
      } else {
        handle.broadcast({
          kind: 'HELLO',
          playerToken: record.playerToken,
          name: record.myName,
          game: record.game,
        });
      }
    },
    [broadcastLobby, handleEnvelope, syncSession],
  );

  useEffect(() => {
    if (!session) return;

    const tryReconnect = () => {
      const curr = sessionRef.current;
      const transport = transportRef.current;
      if (!curr) return;

      if (curr.role === 'guest') {
        if (!hostPeerIdRef.current) {
          setHealth('reconnecting');
          if (transport) {
            transport.broadcast({
              kind: 'HELLO',
              playerToken: curr.playerToken,
              name: curr.myName,
              game: curr.game,
            });
          } else {
            void connectTransport(curr);
          }
        }
      }
    };

    const interval = window.setInterval(tryReconnect, 3500);
    const onOnline = () => {
      const curr = sessionRef.current;
      if (curr) {
        setHealth('reconnecting');
        void connectTransport(curr);
      }
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        tryReconnect();
      }
    };

    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [session?.id, connectTransport]);

  useEffect(() => {
    return () => {
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      transportRef.current?.leave();
    };
  }, []);

  const createRoom = useCallback(
    async (game: GameModeId, myName: string): Promise<OnlineSessionRecord> => {
      const cleanName = myName.trim() || 'Gastgeber';
      savePlayerName(cleanName);
      const token = getOrCreatePlayerToken();
      const roomCode = generateRoomCode();
      const record: OnlineSessionRecord = {
        id: `${game}-${roomCode}`,
        roomCode,
        game,
        role: 'host',
        mySeat: 0,
        myName: cleanName,
        playerToken: token,
        seats: buildInitialSeats(game, cleanName, token),
        started: false,
        updatedAt: Date.now(),
        snapshot: null,
      };
      syncSession(record);
      setCheckStatusText(null);
      await connectTransport(record);
      return record;
    },
    [connectTransport, syncSession],
  );

  const joinRoom = useCallback(
    async (rawCode: string, game: GameModeId, myName: string) => {
      const roomCode = normalizeRoomCode(rawCode);
      const cleanName = myName.trim() || 'Gast';
      savePlayerName(cleanName);
      const token = getOrCreatePlayerToken();
      const record: OnlineSessionRecord = {
        id: `${game}-${roomCode}`,
        roomCode,
        game,
        role: 'guest',
        mySeat: 1,
        myName: cleanName,
        playerToken: token,
        seats: [],
        started: false,
        updatedAt: Date.now(),
        snapshot: null,
      };
      syncSession(record);
      setCheckStatusText(null);
      await connectTransport(record);
    },
    [connectTransport, syncSession],
  );

  const resumeSession = useCallback(
    async (record: OnlineSessionRecord) => {
      syncSession(record);
      setCheckStatusText(null);
      await connectTransport(record);
    },
    [connectTransport, syncSession],
  );

  const disconnectRoom = useCallback(() => {
    transportRef.current?.leave();
    transportRef.current = null;
    hostPeerIdRef.current = null;
    sessionRef.current = null;
    setSession(null);
    setHealth('offline');
    setCheckStatusText(null);
    setLastError(null);
  }, []);

  const runConnectionCheck = useCallback(async (): Promise<boolean> => {
    const curr = sessionRef.current;
    const transport = transportRef.current;
    if (!curr || !transport || curr.role !== 'host') return false;

    const remoteHumans = curr.seats.filter(
      (s) => !s.isAI && s.index !== 0 && s.connected && s.peerId,
    );

    if (remoteHumans.length === 0) {
      setCheckStatusText('Noch keine weiteren menschlichen Spieler verbunden — du kannst auch mit KI starten.');
      return true;
    }

    setCheckInProgress(true);
    setCheckStatusText('Prüfe Verbindung zu allen Spielern …');

    const results = await Promise.all(
      remoteHumans.map(
        (seat) =>
          new Promise<{ seatIndex: number; rtt: number | null }>((resolve) => {
            const probeId = `p-${seat.index}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
            const timeout = window.setTimeout(() => {
              pendingPingsRef.current.delete(probeId);
              resolve({ seatIndex: seat.index, rtt: null });
            }, 3500);

            pendingPingsRef.current.set(probeId, {
              peerId: seat.peerId!,
              seatIndex: seat.index,
              resolve: (rtt) => {
                window.clearTimeout(timeout);
                resolve({ seatIndex: seat.index, rtt });
              },
            });

            transport.sendTo(seat.peerId!, {
              kind: 'PING',
              probeId,
              sentAt: Date.now(),
            });
          }),
      ),
    );

    const latest = sessionRef.current;
    if (!latest) {
      setCheckInProgress(false);
      return false;
    }

    const updatedSeats = latest.seats.map((seat) => {
      const res = results.find((r) => r.seatIndex === seat.index);
      if (!res) return seat;
      return {
        ...seat,
        pingMs: res.rtt,
        checkOk: res.rtt !== null,
        connected: res.rtt !== null,
      };
    });

    const allOk = results.every((r) => r.rtt !== null);
    const updated: OnlineSessionRecord = { ...latest, seats: updatedSeats };
    syncSession(updated);
    broadcastLobby(updated);
    setCheckInProgress(false);
    setCheckStatusText(
      allOk
        ? 'Verbindungs-Check bestanden! Alle Spieler sind erreichbar.'
        : 'Mindestens ein Spieler hat nicht geantwortet — bitte kurz warten oder erneut prüfen.',
    );
    return allOk;
  }, [broadcastLobby, syncSession]);

  const markStarted = useCallback(
    (initialState: unknown) => {
      const curr = sessionRef.current;
      if (!curr || curr.role !== 'host') return;
      const updated: OnlineSessionRecord = {
        ...curr,
        started: true,
        snapshot: initialState,
      };
      syncSession(updated);
      sendFilteredStateToAll(updated, initialState);
    },
    [sendFilteredStateToAll, syncSession],
  );

  const hostPublishState = useCallback(
    (fullState: unknown) => {
      const curr = sessionRef.current;
      if (!curr || curr.role !== 'host') return;
      const updated: OnlineSessionRecord = {
        ...curr,
        started: true,
        snapshot: fullState,
      };
      syncSession(updated);
      sendFilteredStateToAll(updated, fullState);
    },
    [sendFilteredStateToAll, syncSession],
  );

  const guestSendAction = useCallback((action: unknown) => {
    const curr = sessionRef.current;
    const transport = transportRef.current;
    if (!curr || !transport || curr.role !== 'guest') return;
    const payload: NetEnvelope = {
      kind: 'ACTION',
      playerToken: curr.playerToken,
      action,
    };
    if (hostPeerIdRef.current) {
      transport.sendTo(hostPeerIdRef.current, payload);
    } else {
      transport.broadcast(payload);
    }
  }, []);

  const allHumansChecked =
    session !== null &&
    session.role === 'host' &&
    session.seats
      .filter((s) => !s.isAI && s.index !== 0)
      .every((s) => s.connected && s.checkOk);

  return {
    session,
    health,
    checkInProgress,
    checkStatusText,
    allHumansChecked,
    lastError,
    savedSessions,
    createRoom,
    joinRoom,
    resumeSession,
    disconnectRoom,
    runConnectionCheck,
    markStarted,
    hostPublishState,
    guestSendAction,
    onRemoteAction: (handler) => {
      remoteActionHandlerRef.current = handler;
    },
    onStateSync: (handler) => {
      stateSyncHandlerRef.current = handler;
    },
    refreshSavedSessions,
  };
}
