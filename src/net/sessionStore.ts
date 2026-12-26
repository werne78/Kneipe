import type { OnlineSessionRecord } from './types';

const SESSIONS_KEY = 'kneipe.online.sessions.v1';
const PLAYER_TOKEN_KEY = 'kneipe.online.playerToken.v1';
const PLAYER_NAME_KEY = 'kneipe.online.playerName.v1';

export function getOrCreatePlayerToken(): string {
  try {
    const existing = localStorage.getItem(PLAYER_TOKEN_KEY);
    if (existing) return existing;
    const token =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `p-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(PLAYER_TOKEN_KEY, token);
    return token;
  } catch {
    return `p-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function loadSavedPlayerName(): string {
  try {
    return localStorage.getItem(PLAYER_NAME_KEY) ?? 'Spieler';
  } catch {
    return 'Spieler';
  }
}

export function savePlayerName(name: string): void {
  try {
    localStorage.setItem(PLAYER_NAME_KEY, name.trim() || 'Spieler');
  } catch {
    // ignore
  }
}

export function loadOnlineSessions(): OnlineSessionRecord[] {
  try {
    const raw = localStorage.getItem(SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as OnlineSessionRecord[]).sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export function upsertOnlineSession(session: OnlineSessionRecord): OnlineSessionRecord[] {
  const existing = loadOnlineSessions().filter((s) => s.id !== session.id);
  const next = [{ ...session, updatedAt: Date.now() }, ...existing];
  try {
    localStorage.setItem(SESSIONS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function deleteOnlineSession(id: string): OnlineSessionRecord[] {
  const next = loadOnlineSessions().filter((s) => s.id !== id);
  try {
    localStorage.setItem(SESSIONS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}
