import type { GameModeId } from '../ui/components/RulesWizardModal';

/** 4-stelliger alphanumerischer Raumcode ohne verwechselbare Zeichen (kein 0/O, 1/I/L). */
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function generateRoomCode(): string {
  let code = '';
  const bytes = new Uint8Array(4);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
    for (let i = 0; i < 4; i++) {
      code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
    }
  } else {
    for (let i = 0; i < 4; i++) {
      code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
  }
  return code;
}

export function normalizeRoomCode(input: string): string {
  return input
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4);
}

export function isValidRoomCode(code: string): boolean {
  return /^[A-Z0-9]{4}$/.test(code);
}

export interface InviteParams {
  readonly roomCode: string;
  readonly game: GameModeId;
}

export function buildInviteUrl(
  roomCode: string,
  game: GameModeId,
  baseHref?: string,
): string {
  const normalized = normalizeRoomCode(roomCode);
  const rawBase =
    baseHref ??
    (typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://werne78.github.io/Kneipe/');
  const url = new URL(rawBase);
  url.searchParams.set('join', normalized);
  url.searchParams.set('game', game);
  return url.toString();
}

export function parseInviteParams(search: string): InviteParams | null {
  try {
    const params = new URLSearchParams(search);
    const rawJoin = params.get('join');
    if (!rawJoin) return null;
    const roomCode = normalizeRoomCode(rawJoin);
    if (!isValidRoomCode(roomCode)) return null;
    const rawGame = params.get('game');
    const game: GameModeId =
      rawGame === 'schafkopf' || rawGame === 'doppelkopf' ? rawGame : 'skat';
    return { roomCode, game };
  } catch {
    return null;
  }
}

export interface OnlineSeat {
  readonly index: number;
  readonly name: string;
  readonly isAI: boolean;
  readonly playerToken: string | null;
  readonly peerId: string | null;
  readonly connected: boolean;
  readonly pingMs: number | null;
  readonly checkOk: boolean;
}

export type ConnectionHealth = 'connecting' | 'connected' | 'reconnecting' | 'offline';

export interface OnlineSessionRecord {
  readonly id: string; // `${game}-${roomCode}`
  readonly roomCode: string;
  readonly game: GameModeId;
  readonly role: 'host' | 'guest';
  readonly mySeat: number;
  readonly myName: string;
  readonly playerToken: string;
  readonly seats: readonly OnlineSeat[];
  readonly started: boolean;
  readonly updatedAt: number;
  /** Persistierter Spielzustand (beim Host voller State, beim Gast gefilterter State) */
  readonly snapshot: unknown | null;
}

export type NetEnvelope =
  | {
      readonly kind: 'HELLO';
      readonly playerToken: string;
      readonly name: string;
      readonly game: GameModeId;
    }
  | {
      readonly kind: 'LOBBY_SYNC';
      readonly game: GameModeId;
      readonly started: boolean;
      readonly seats: readonly OnlineSeat[];
      readonly yourSeat: number;
    }
  | {
      readonly kind: 'PING';
      readonly probeId: string;
      readonly sentAt: number;
    }
  | {
      readonly kind: 'PONG';
      readonly probeId: string;
      readonly sentAt: number;
    }
  | {
      readonly kind: 'STATE_SYNC';
      readonly game: GameModeId;
      readonly yourSeat: number;
      readonly seats: readonly OnlineSeat[];
      readonly state: unknown;
    }
  | {
      readonly kind: 'ACTION';
      readonly playerToken: string;
      readonly action: unknown;
    }
  | {
      readonly kind: 'REJECT';
      readonly reason: string;
    };
