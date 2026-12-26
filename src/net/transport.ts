import type { NetEnvelope } from './types';

export interface RoomTransportHandlers {
  onPeerJoin: (peerId: string) => void;
  onPeerLeave: (peerId: string) => void;
  onMessage: (envelope: NetEnvelope, peerId: string) => void;
}

export interface RoomTransportHandle {
  readonly selfId: string;
  sendTo: (peerId: string, envelope: NetEnvelope) => void;
  broadcast: (envelope: NetEnvelope) => void;
  getPeerIds: () => string[];
  leave: () => void;
}

function shouldUseLocalBroadcastTransport(): boolean {
  try {
    return new URLSearchParams(window.location.search).get('transport') === 'local';
  } catch {
    return false;
  }
}

function joinLocalBroadcastRoom(
  roomKey: string,
  handlers: RoomTransportHandlers,
): RoomTransportHandle {
  const selfId = `local-${Math.random().toString(36).slice(2, 10)}`;
  const channel = new BroadcastChannel(`kneipe-room-${roomKey}`);
  const peers = new Set<string>();

  type WireMsg =
    | { type: 'JOIN'; from: string }
    | { type: 'JOIN_ACK'; from: string; to: string }
    | { type: 'LEAVE'; from: string }
    | { type: 'DATA'; from: string; to?: string; payload: NetEnvelope };

  channel.onmessage = (ev: MessageEvent<WireMsg>) => {
    const msg = ev.data;
    if (!msg || msg.from === selfId) return;

    if (msg.type === 'JOIN') {
      if (!peers.has(msg.from)) {
        peers.add(msg.from);
        handlers.onPeerJoin(msg.from);
      }
      channel.postMessage({ type: 'JOIN_ACK', from: selfId, to: msg.from } satisfies WireMsg);
    } else if (msg.type === 'JOIN_ACK' && msg.to === selfId) {
      if (!peers.has(msg.from)) {
        peers.add(msg.from);
        handlers.onPeerJoin(msg.from);
      }
    } else if (msg.type === 'LEAVE') {
      if (peers.delete(msg.from)) {
        handlers.onPeerLeave(msg.from);
      }
    } else if (msg.type === 'DATA') {
      if (!msg.to || msg.to === selfId) {
        if (!peers.has(msg.from)) {
          peers.add(msg.from);
          handlers.onPeerJoin(msg.from);
        }
        handlers.onMessage(msg.payload, msg.from);
      }
    }
  };

  channel.postMessage({ type: 'JOIN', from: selfId } satisfies WireMsg);

  return {
    selfId,
    sendTo: (peerId, envelope) => {
      channel.postMessage({
        type: 'DATA',
        from: selfId,
        to: peerId,
        payload: envelope,
      } satisfies WireMsg);
    },
    broadcast: (envelope) => {
      channel.postMessage({
        type: 'DATA',
        from: selfId,
        payload: envelope,
      } satisfies WireMsg);
    },
    getPeerIds: () => Array.from(peers),
    leave: () => {
      try {
        channel.postMessage({ type: 'LEAVE', from: selfId } satisfies WireMsg);
        channel.close();
      } catch {
        // ignore
      }
    },
  };
}

export async function joinP2PRoom(
  roomCode: string,
  handlers: RoomTransportHandlers,
): Promise<RoomTransportHandle> {
  const roomKey = `kneipe-v1-${roomCode.toUpperCase()}`;

  if (shouldUseLocalBroadcastTransport()) {
    return joinLocalBroadcastRoom(roomKey, handlers);
  }

  const trystero = await import('trystero');
  const room = trystero.joinRoom(
    {
      appId: 'io.github.werne78.kneipe.p2p.v1',
      rtcConfig: {
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
        ],
      },
    },
    roomKey,
  );

  const msgAction = room.makeAction<string>('msg');
  const peers = new Set<string>();
  const selfId = `p2p-${Math.random().toString(36).slice(2, 10)}`;

  room.onPeerJoin(({ peerId }) => {
    peers.add(peerId);
    handlers.onPeerJoin(peerId);
  });

  room.onPeerLeave(({ peerId }) => {
    peers.delete(peerId);
    handlers.onPeerLeave(peerId);
  });

  msgAction.onMessage((raw, { peerId }) => {
    try {
      const parsed = JSON.parse(raw) as NetEnvelope;
      handlers.onMessage(parsed, peerId);
    } catch {
      // ignore
    }
  });

  return {
    selfId,
    sendTo: (peerId, envelope) => {
      void msgAction.send(JSON.stringify(envelope), { target: peerId });
    },
    broadcast: (envelope) => {
      void msgAction.send(JSON.stringify(envelope));
    },
    getPeerIds: () => Array.from(peers),
    leave: () => {
      try {
        void room.leave();
      } catch {
        // ignore
      }
    },
  };
}
