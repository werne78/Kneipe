import type { GameModeId } from '../ui/components/RulesWizardModal';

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
  readonly id: string;
  readonly roomCode: string;
  readonly game: GameModeId;
  readonly role: 'host' | 'guest';
  readonly mySeat: number;
  readonly myName: string;
  readonly playerToken: string;
  readonly seats: readonly OnlineSeat[];
  readonly started: boolean;
  readonly updatedAt: number;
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
