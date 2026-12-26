import type { AIDifficulty } from '../ai/types';
import type { PlayerIndex } from '../engine/types';
import type { CardThemeId } from '../themes';

export interface AppSettings {
  readonly leftAIDifficulty: AIDifficulty;
  readonly rightAIDifficulty: AIDifficulty;
  readonly highlightLegalCards: boolean;
  readonly aiDelayMs: number;
  readonly cardTheme: CardThemeId;
}

export interface ScoreSheetEntry {
  readonly roundNumber: number;
  readonly declarer: PlayerIndex | null;
  readonly gameLabel: string;
  readonly bidValue: number;
  readonly pointsDelta: number;
  readonly won: boolean;
  readonly totals: readonly [number, number, number];
}

const SETTINGS_KEY = 'kneipe.settings.v1';
const SCORES_KEY = 'kneipe.scores.v1';

export const DEFAULT_SETTINGS: AppSettings = {
  leftAIDifficulty: 'intermediate',
  rightAIDifficulty: 'intermediate',
  highlightLegalCards: true,
  aiDelayMs: 450,
  cardTheme: 'german-classic',
};

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      leftAIDifficulty: parsed.leftAIDifficulty ?? DEFAULT_SETTINGS.leftAIDifficulty,
      rightAIDifficulty: parsed.rightAIDifficulty ?? DEFAULT_SETTINGS.rightAIDifficulty,
      highlightLegalCards: parsed.highlightLegalCards ?? DEFAULT_SETTINGS.highlightLegalCards,
      aiDelayMs: typeof parsed.aiDelayMs === 'number' ? parsed.aiDelayMs : DEFAULT_SETTINGS.aiDelayMs,
      cardTheme:
        parsed.cardTheme === 'french-classic' || parsed.cardTheme === 'german-classic'
          ? parsed.cardTheme
          : DEFAULT_SETTINGS.cardTheme,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function loadScoreSheet(): ScoreSheetEntry[] {
  try {
    const raw = localStorage.getItem(SCORES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ScoreSheetEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveScoreSheet(entries: readonly ScoreSheetEntry[]): void {
  try {
    localStorage.setItem(SCORES_KEY, JSON.stringify(entries));
  } catch {
    // ignore
  }
}
