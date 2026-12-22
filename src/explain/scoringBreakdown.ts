import { GAME_TYPE_NAMES } from '../engine/deck';
import {
  calculateMinPossibleMultiplier,
  calculateSpitzen,
  getBaseValue,
} from '../engine/scoring';
import type { Card, Declaration, GameResult } from '../engine/types';
import type { DeclarationPreview, ScoringBreakdown, ScoringLineItem } from './types';

export function formatDeclarationName(declaration: Declaration): string {
  const parts: string[] = [GAME_TYPE_NAMES[declaration.gameType]];
  if (declaration.hand) parts.push('Hand');
  if (declaration.ouvert) {
    parts.push('Ouvert');
  } else if (declaration.schwarzAnnounced) {
    parts.push('Schwarz angesagt');
  } else if (declaration.schneiderAnnounced) {
    parts.push('Schneider angesagt');
  }
  return parts.join(' ');
}

export function buildDeclarationPreview(
  declaration: Declaration,
  knownDeclarerCards: readonly Card[],
  bidValue: number,
): DeclarationPreview {
  const gameLabel = formatDeclarationName(declaration);
  const baseValue = getBaseValue(declaration);
  const lines: ScoringLineItem[] = [];

  if (declaration.gameType === 'null') {
    lines.push({
      label: `${gameLabel} (Festwert)`,
      value: `${baseValue} Punkte`,
      highlight: 'neutral',
    });
    const isOverbidRisk = baseValue < bidValue;
    return {
      gameLabel,
      baseValue,
      spitzenText: null,
      minMultiplier: 1,
      minGameValue: baseValue,
      bidValue,
      isOverbidRisk,
      warning: isOverbidRisk
        ? `Achtung: ${gameLabel} hat nur den Wert ${baseValue}, aber du hast ${bidValue} gereizt (Überreizen!).`
        : null,
      lines,
    };
  }

  const spitzen = calculateSpitzen(knownDeclarerCards, declaration.gameType)!;
  const spitzenLabel = spitzen.type === 'mit' ? 'Mit' : 'Ohne';
  const spitzenText = `${spitzenLabel} ${spitzen.count} (${spitzen.matadors.slice(0, 4).join(', ')}${
    spitzen.matadors.length > 4 ? ', …' : ''
  })`;

  lines.push({
    label: `Spitzen (${spitzenLabel} ${spitzen.count})`,
    value: `${spitzen.count}`,
  });
  lines.push({ label: 'Spiel', value: '+1' });
  if (declaration.hand) {
    lines.push({ label: 'Handspiel', value: '+1' });
  }
  if (declaration.schneiderAnnounced) {
    lines.push({ label: 'Schneider & angesagt', value: '+2' });
  }
  if (declaration.schwarzAnnounced) {
    lines.push({ label: 'Schwarz & angesagt', value: '+2' });
  }
  if (declaration.ouvert) {
    lines.push({ label: 'Ouvert', value: '+1' });
  }

  const minMultiplier = calculateMinPossibleMultiplier(declaration, spitzen.count);
  const minGameValue = minMultiplier * baseValue;

  lines.push({
    label: `Grundwert (${GAME_TYPE_NAMES[declaration.gameType]})`,
    value: `× ${baseValue}`,
  });
  lines.push({
    label: 'Mindest-Spielwert',
    value: `${minGameValue} Punkte`,
    highlight: minGameValue >= bidValue ? 'positive' : 'warning',
  });

  const isOverbidRisk = minGameValue < bidValue;
  const handNote = declaration.hand
    ? ' (Hinweis: Im Handspiel zählen die 2 Karten im Skat am Ende für die Spitzen mit.)'
    : '';

  return {
    gameLabel,
    baseValue,
    spitzenText,
    minMultiplier,
    minGameValue,
    bidValue,
    isOverbidRisk,
    warning: isOverbidRisk
      ? `Achtung Überreizen: Dein Mindestwert (${minGameValue}) liegt unter dem Reizgebot (${bidValue}). Du bräuchtest mindestens Schneider/Schwarz${handNote}`
      : null,
    lines,
  };
}

export function buildScoringBreakdown(result: GameResult): ScoringBreakdown {
  const gameLabel = formatDeclarationName(result.declaration);
  const lines: ScoringLineItem[] = [];

  if (result.declaration.gameType === 'null') {
    lines.push({ label: 'Spielart', value: gameLabel });
    lines.push({ label: 'Festwert (ISkO)', value: `${result.baseValue}` });
    lines.push({ label: 'Reizwert', value: `${result.bidValue}` });
    lines.push({
      label: 'Stiche Alleinspieler',
      value: `${result.declarerTricks}`,
      highlight: result.declarerTricks === 0 ? 'positive' : 'negative',
    });

    const overbidExplanation = result.overbid
      ? `Überreizt: ${gameLabel} ist ${result.baseValue} wert, gereizt wurde aber ${result.bidValue}.`
      : null;

    const formula = result.won
      ? `${gameLabel} = +${result.finalScore}`
      : `Verloren (doppelt): ${result.finalScore}`;

    return {
      headline: result.won ? `${gameLabel} gewonnen!` : `${gameLabel} verloren`,
      formula,
      lines,
      overbidExplanation,
    };
  }

  const spitzen = result.spitzen!;
  const spitzenWord = spitzen.type === 'mit' ? 'Mit' : 'Ohne';

  lines.push({
    label: `Spitzen (${spitzenWord} ${spitzen.count})`,
    value: `${spitzen.count}`,
  });
  lines.push({ label: 'Spiel', value: '+1' });
  if (result.declaration.hand) lines.push({ label: 'Hand', value: '+1' });
  if (result.schneiderAchieved || result.declaration.schneiderAnnounced) {
    lines.push({ label: 'Schneider', value: '+1' });
  }
  if (result.declaration.schneiderAnnounced) {
    lines.push({ label: 'Schneider angesagt', value: '+1' });
  }
  if (result.schwarzAchieved || result.declaration.schwarzAnnounced) {
    lines.push({ label: 'Schwarz', value: '+1' });
  }
  if (result.declaration.schwarzAnnounced) {
    lines.push({ label: 'Schwarz angesagt', value: '+1' });
  }
  if (result.declaration.ouvert) {
    lines.push({ label: 'Ouvert', value: '+1' });
  }

  lines.push({
    label: 'Multiplikator × Grundwert',
    value: `${result.multiplier} × ${result.baseValue} = ${result.rawGameValue}`,
  });
  lines.push({
    label: 'Augen (Alleinspieler : Gegner)',
    value: `${result.declarerPoints} : ${result.opponentPoints}`,
    highlight: result.declarerPoints >= 61 ? 'positive' : 'negative',
  });
  lines.push({
    label: 'Reizwert',
    value: `${result.bidValue}`,
    highlight: result.overbid ? 'negative' : 'neutral',
  });

  let overbidExplanation: string | null = null;
  let formula: string;

  if (result.overbid) {
    const reqMult = Math.ceil(result.bidValue / result.baseValue);
    overbidExplanation = `Überreizt! Der erzielte Spielwert (${result.rawGameValue}) reicht nicht für das Reizgebot (${result.bidValue}). Nach ISkO wird auf das nächste Vielfache von ${result.baseValue} aufgerundet (${reqMult} × ${result.baseValue} = ${reqMult * result.baseValue}) und doppelt abgezogen: ${result.finalScore}.`;
    formula = `Überreizt: -2 × (${reqMult} × ${result.baseValue}) = ${result.finalScore}`;
  } else if (result.won) {
    formula = `${spitzenWord} ${spitzen.count}, Spiel ${result.multiplier} × ${result.baseValue} = +${result.finalScore}`;
  } else {
    formula = `Verloren: -2 × (${result.multiplier} × ${result.baseValue}) = ${result.finalScore}`;
  }

  const headline = result.overbid
    ? `${gameLabel} überreizt!`
    : result.won
      ? `${gameLabel} gewonnen!`
      : `${gameLabel} verloren`;

  return {
    headline,
    formula,
    lines,
    overbidExplanation,
  };
}
