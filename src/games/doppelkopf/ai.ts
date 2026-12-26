import type { AIDifficulty } from '../../ai/types';
import { CARD_POINTS, mulberry32 } from '../../engine/deck';
import type { FourPlayerIndex } from '../schafkopf/types';
import {
  determineDokoTrickWinner,
  getDokoCardStrength,
  getDokoEffectiveSuit,
  getDokoLegalCards,
  isDokoTrump,
} from './rules';
import type { DokoAction, DokoCard, DokoState, DokoTeam } from './types';

export function decideDokoAIAction(
  state: DokoState,
  player: FourPlayerIndex,
  difficulty: AIDifficulty,
  seed: number,
): DokoAction {
  const rand = mulberry32(seed);
  const hand = state.hands[player];
  const legal = getDokoLegalCards(hand, state.currentTrick);

  if (legal.length === 1) {
    return { type: 'PLAY_CARD', player, cardId: legal[0].id };
  }

  if (difficulty === 'beginner' && rand() < 0.4) {
    const pick = legal[Math.floor(rand() * legal.length)];
    return { type: 'PLAY_CARD', player, cardId: pick.id };
  }

  const plays = state.currentTrick?.plays ?? [];
  const ownTeam: DokoTeam = state.rePlayers.includes(player) ? 're' : 'kontra';

  if (plays.length === 0) {
    const nonTrumpAces = legal.filter((c) => !isDokoTrump(c) && c.rank === 'ass');
    if (nonTrumpAces.length > 0) {
      return { type: 'PLAY_CARD', player, cardId: nonTrumpAces[0].id };
    }
    const safeLeads = legal.filter(
      (c) => !(c.suit === 'schellen' && c.rank === 'ass') && !(c.suit === 'herz' && c.rank === '10'),
    );
    const pool = safeLeads.length > 0 ? safeLeads : legal;
    const pick = [...pool].sort((a, b) => CARD_POINTS[a.rank] - CARD_POINTS[b.rank])[0];
    return { type: 'PLAY_CARD', player, cardId: pick.id };
  }

  const ledEff = getDokoEffectiveSuit(plays[0].card);
  const currentWinner = determineDokoTrickWinner(plays);
  const winnerRevealedTeam = state.revealedTeams[currentWinner];
  const partnerLeading = winnerRevealedTeam !== null && winnerRevealedTeam === ownTeam;

  let maxStr = -1;
  for (const p of plays) {
    const s = getDokoCardStrength(p.card, ledEff);
    if (s > maxStr) maxStr = s;
  }

  if (partnerLeading && (plays.length === 3 || maxStr >= 203)) {
    const schmier = [...legal].sort((a, b) => CARD_POINTS[b.rank] - CARD_POINTS[a.rank])[0];
    return { type: 'PLAY_CARD', player, cardId: schmier.id };
  }

  const trickPoints = plays.reduce((sum, p) => sum + CARD_POINTS[p.card.rank], 0);
  const winners: DokoCard[] = legal.filter(
    (c) => getDokoCardStrength(c, ledEff) > maxStr,
  );

  if (winners.length > 0 && (plays.length === 3 || trickPoints >= 14 || difficulty === 'strong')) {
    const cheapestWin = winners.sort(
      (a, b) => getDokoCardStrength(a, ledEff) - getDokoCardStrength(b, ledEff),
    )[0];
    return { type: 'PLAY_CARD', player, cardId: cheapestWin.id };
  }

  const dump = [...legal].sort((a, b) => {
    const aFuchs = a.suit === 'schellen' && a.rank === 'ass' ? 50 : 0;
    const bFuchs = b.suit === 'schellen' && b.rank === 'ass' ? 50 : 0;
    const aDulle = a.suit === 'herz' && a.rank === '10' ? 100 : 0;
    const bDulle = b.suit === 'herz' && b.rank === '10' ? 100 : 0;
    return aDulle + aFuchs + CARD_POINTS[a.rank] - (bDulle + bFuchs + CARD_POINTS[b.rank]);
  })[0];

  return { type: 'PLAY_CARD', player, cardId: dump.id };
}
