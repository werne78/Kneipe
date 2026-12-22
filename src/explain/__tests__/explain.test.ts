import { describe, expect, it } from 'vitest';
import { calculateGameResult } from '../../engine/scoring';
import type { Card, CardId, Rank, Suit } from '../../engine/types';
import { explainIllegalMove } from '../illegalMove';
import { buildDeclarationPreview, buildScoringBreakdown } from '../scoringBreakdown';

function card(suit: Suit, rank: Rank): Card {
  return { id: `${suit}-${rank}` as CardId, suit, rank };
}

describe('Kontextbezogene Zug-Erklärung', () => {
  it('erklärt den Sonderfall "Unter ist Trumpf, bedient keine Fehlfarbe"', () => {
    const hand = [card('schellen', 'unter'), card('schellen', '9'), card('herz', 'ass')];
    const trick = {
      index: 0,
      leader: 1 as const,
      plays: [{ player: 1 as const, card: card('schellen', 'ass') }],
    };

    const exp = explainIllegalMove(card('schellen', 'unter'), hand, trick, 'eichel');
    expect(exp).not.toBeNull();
    expect(exp!.ruleId).toBe('UNTER_IST_TRUMPF');
    expect(exp!.summary).toContain('Schellen Unter');
    expect(exp!.detail).toContain('Schellen 9');
  });

  it('erklärt Trumpf-Bedienpflicht im Grand', () => {
    const hand = [card('eichel', 'ass'), card('herz', 'unter')];
    const trick = {
      index: 0,
      leader: 1 as const,
      plays: [{ player: 1 as const, card: card('eichel', 'unter') }],
    };

    const exp = explainIllegalMove(card('eichel', 'ass'), hand, trick, 'grand');
    expect(exp?.ruleId).toBe('BEDIENPFLICHT_TRUMPF_GRAND');
    expect(exp?.detail).toContain('Herz Unter');
  });

  it('gibt null für legale Karten zurück', () => {
    const hand = [card('herz', '7'), card('eichel', 'ass')];
    const trick = {
      index: 0,
      leader: 1 as const,
      plays: [{ player: 1 as const, card: card('herz', 'ass') }],
    };
    expect(explainIllegalMove(card('herz', '7'), hand, trick, 'schellen')).toBeNull();
  });
});

describe('Interaktiver Reizwert- & Abrechnungs-Erklärer', () => {
  it('warnt bei Überreizen-Risiko in der Ansage-Vorschau', () => {
    const preview = buildDeclarationPreview(
      {
        gameType: 'schellen',
        hand: false,
        schneiderAnnounced: false,
        schwarzAnnounced: false,
        ouvert: false,
      },
      [card('gruen', 'unter'), card('schellen', 'ass')],
      20,
    );
    expect(preview.minGameValue).toBe(18);
    expect(preview.isOverbidRisk).toBe(true);
    expect(preview.warning).toContain('Überreizen');
  });

  it('schlüsselt Überreizen in der Endabrechnung nachvollziehbar auf', () => {
    const res = calculateGameResult({
      declarer: 0,
      declaration: {
        gameType: 'schellen',
        hand: false,
        schneiderAnnounced: false,
        schwarzAnnounced: false,
        ouvert: false,
      },
      bidValue: 20,
      declarerAllCards: [card('gruen', 'unter'), card('schellen', 'ass')],
      declarerPoints: 68,
      declarerTricks: 6,
      endReason: 'normal',
    });
    const breakdown = buildScoringBreakdown(res);
    expect(breakdown.overbidExplanation).toContain('-54');
    expect(breakdown.formula).toContain('-54');
  });
});
