import type { FourPlayerIndex } from '../schafkopf/types';
import {
  calculateDokoTrickPoints,
  determineDokoTrickWinner,
  getDokoLegalCards,
  shuffleDokoDeck,
  sortDokoHand,
} from './rules';
import type {
  DokoAction,
  DokoCard,
  DokoResult,
  DokoSpecialPoint,
  DokoState,
  DokoTeam,
  DokoTrick,
} from './types';

export function createInitialDokoState(
  dealer: FourPlayerIndex,
  seed: number = Date.now(),
): DokoState {
  const deck = shuffleDokoDeck(seed);
  const hands: [DokoCard[], DokoCard[], DokoCard[], DokoCard[]] = [
    sortDokoHand(deck.slice(0, 12)),
    sortDokoHand(deck.slice(12, 24)),
    sortDokoHand(deck.slice(24, 36)),
    sortDokoHand(deck.slice(36, 48)),
  ];

  const rePlayers: FourPlayerIndex[] = [];
  for (let p = 0; p < 4; p++) {
    if (hands[p].some((c) => c.suit === 'eichel' && c.rank === 'ober')) {
      rePlayers.push(p as FourPlayerIndex);
    }
  }

  const leader = ((dealer + 1) % 4) as FourPlayerIndex;
  const ownTeam: DokoTeam = rePlayers.includes(0) ? 're' : 'kontra';

  return {
    seed,
    dealer,
    phase: 'TRICK_PLAY',
    hands,
    rePlayers,
    revealedTeams: [ownTeam, null, null, null],
    reAnnounced: false,
    kontraAnnounced: false,
    currentTrick: {
      index: 0,
      leader,
      plays: [],
    },
    completedTricks: [],
    result: null,
  };
}

export function getActiveDokoPlayer(state: DokoState): FourPlayerIndex | null {
  if (state.phase !== 'TRICK_PLAY' || !state.currentTrick) return null;
  return ((state.currentTrick.leader + state.currentTrick.plays.length) %
    4) as FourPlayerIndex;
}

export function canAnnounceTeam(state: DokoState, player: FourPlayerIndex): DokoTeam | null {
  if (state.phase !== 'TRICK_PLAY') return null;
  if (state.hands[player].length < 11) return null;
  const isRe = state.rePlayers.includes(player);
  if (isRe && !state.reAnnounced) return 're';
  if (!isRe && !state.kontraAnnounced) return 'kontra';
  return null;
}

function finalizeDoko(
  state: DokoState,
  completedTricks: readonly DokoTrick[],
): DokoState {
  const rePlayers = state.rePlayers;
  const kontraPlayers = ([0, 1, 2, 3] as FourPlayerIndex[]).filter(
    (p) => !rePlayers.includes(p),
  );
  const isSilentSolo = rePlayers.length === 1;

  let rePoints = 0;
  let reTricks = 0;
  const specialPoints: DokoSpecialPoint[] = [];

  for (let i = 0; i < completedTricks.length; i++) {
    const trick = completedTricks[i];
    const winner = trick.winner!;
    const winnerTeam: DokoTeam = rePlayers.includes(winner) ? 're' : 'kontra';
    const pts = trick.points ?? 0;

    if (winnerTeam === 're') {
      rePoints += pts;
      reTricks += 1;
    }

    if (pts >= 40) {
      specialPoints.push({
        team: winnerTeam,
        label: `Doppelkopf (${pts} Augen in Stich ${i + 1})`,
        points: 1,
      });
    }

    for (const play of trick.plays) {
      if (play.card.suit === 'schellen' && play.card.rank === 'ass') {
        const foxTeam: DokoTeam = rePlayers.includes(play.player) ? 're' : 'kontra';
        if (foxTeam !== winnerTeam) {
          specialPoints.push({
            team: winnerTeam,
            label: 'Fuchs gefangen',
            points: 1,
          });
        }
      }
    }

    if (i === 11) {
      const winPlay = trick.plays.find((p) => p.player === winner);
      if (winPlay && winPlay.card.suit === 'eichel' && winPlay.card.rank === 'unter') {
        specialPoints.push({
          team: winnerTeam,
          label: 'Karlchen macht den letzten Stich',
          points: 1,
        });
      }
    }
  }

  const kontraPoints = 240 - rePoints;
  const winnerTeam: DokoTeam = rePoints >= 121 ? 're' : 'kontra';
  const loserPoints = winnerTeam === 're' ? kontraPoints : rePoints;
  const loserTricks = winnerTeam === 're' ? 12 - reTricks : reTricks;

  const breakdown: { label: string; value: string }[] = [];
  let basePts = 1;
  breakdown.push({ label: 'Gewonnen', value: '+1' });

  if (winnerTeam === 'kontra' && !isSilentSolo) {
    basePts += 1;
    breakdown.push({ label: 'Gegen die Alten', value: '+1' });
  }
  if (loserPoints < 90) {
    basePts += 1;
    breakdown.push({ label: 'Keine 90', value: '+1' });
  }
  if (loserPoints < 60) {
    basePts += 1;
    breakdown.push({ label: 'Keine 60', value: '+1' });
  }
  if (loserPoints < 30) {
    basePts += 1;
    breakdown.push({ label: 'Keine 30', value: '+1' });
  }
  if (loserTricks === 0) {
    basePts += 1;
    breakdown.push({ label: 'Schwarz', value: '+1' });
  }
  if (state.reAnnounced) {
    basePts += 2;
    breakdown.push({ label: 'Re angesagt', value: '+2' });
  }
  if (state.kontraAnnounced) {
    basePts += 2;
    breakdown.push({ label: 'Kontra angesagt', value: '+2' });
  }

  let specialNet = 0;
  if (!isSilentSolo) {
    for (const sp of specialPoints) {
      const signed = sp.team === winnerTeam ? sp.points : -sp.points;
      specialNet += signed;
      breakdown.push({
        label: `${sp.label} (${sp.team === 're' ? 'Re' : 'Kontra'})`,
        value: signed > 0 ? `+${signed}` : `${signed}`,
      });
    }
  }

  const gameValue = Math.max(1, basePts + specialNet);
  const deltas: [number, number, number, number] = [0, 0, 0, 0];

  if (isSilentSolo) {
    const soloPlayer = rePlayers[0];
    const sign = winnerTeam === 're' ? 1 : -1;
    for (let p = 0; p < 4; p++) {
      deltas[p] = p === soloPlayer ? sign * gameValue * 3 : -sign * gameValue;
    }
  } else {
    for (let p = 0; p < 4; p++) {
      const pTeam: DokoTeam = rePlayers.includes(p as FourPlayerIndex) ? 're' : 'kontra';
      deltas[p] = pTeam === winnerTeam ? gameValue : -gameValue;
    }
  }

  const result: DokoResult = {
    rePlayers,
    kontraPlayers,
    isSilentSolo,
    rePoints,
    kontraPoints,
    winnerTeam,
    reAnnounced: state.reAnnounced,
    kontraAnnounced: state.kontraAnnounced,
    specialPoints,
    breakdown,
    gameValue,
    deltas,
  };

  const allRevealed: [DokoTeam, DokoTeam, DokoTeam, DokoTeam] = [
    rePlayers.includes(0) ? 're' : 'kontra',
    rePlayers.includes(1) ? 're' : 'kontra',
    rePlayers.includes(2) ? 're' : 'kontra',
    rePlayers.includes(3) ? 're' : 'kontra',
  ];

  return {
    ...state,
    phase: 'SCORING',
    revealedTeams: allRevealed,
    currentTrick: null,
    completedTricks,
    result,
  };
}

export function dispatchDokoAction(state: DokoState, action: DokoAction): DokoState {
  if (action.type === 'ANNOUNCE') {
    const allowed = canAnnounceTeam(state, action.player);
    if (allowed !== action.team) {
      throw new Error('Ansage jetzt nicht möglich.');
    }
    const nextRevealed = [...state.revealedTeams] as [
      DokoTeam | null,
      DokoTeam | null,
      DokoTeam | null,
      DokoTeam | null,
    ];
    nextRevealed[action.player] = action.team;
    return {
      ...state,
      reAnnounced: state.reAnnounced || action.team === 're',
      kontraAnnounced: state.kontraAnnounced || action.team === 'kontra',
      revealedTeams: nextRevealed,
    };
  }

  if (state.phase !== 'TRICK_PLAY' || !state.currentTrick) {
    throw new Error('Kein laufendes Doppelkopf-Spiel.');
  }
  const expected = getActiveDokoPlayer(state);
  if (action.player !== expected) {
    throw new Error(`Spieler ${action.player} ist nicht am Zug.`);
  }

  const hand = state.hands[action.player];
  const card = hand.find((c) => c.id === action.cardId);
  if (!card) throw new Error('Karte nicht auf der Hand.');

  const legal = getDokoLegalCards(hand, state.currentTrick);
  if (!legal.some((c) => c.id === card.id)) {
    throw new Error('Bedienpflicht im Doppelkopf verletzt.');
  }

  const nextHands = [...state.hands] as [
    readonly DokoCard[],
    readonly DokoCard[],
    readonly DokoCard[],
    readonly DokoCard[],
  ];
  nextHands[action.player] = hand.filter((c) => c.id !== card.id);

  const nextRevealed = [...state.revealedTeams] as [
    DokoTeam | null,
    DokoTeam | null,
    DokoTeam | null,
    DokoTeam | null,
  ];
  if (card.suit === 'eichel' && card.rank === 'ober') {
    nextRevealed[action.player] = 're';
  }

  const nextPlays = [...state.currentTrick.plays, { player: action.player, card }];

  if (nextPlays.length < 4) {
    return {
      ...state,
      hands: nextHands,
      revealedTeams: nextRevealed,
      currentTrick: {
        ...state.currentTrick,
        plays: nextPlays,
      },
    };
  }

  const winner = determineDokoTrickWinner(nextPlays);
  const points = calculateDokoTrickPoints(nextPlays);
  const finished: DokoTrick = {
    ...state.currentTrick,
    plays: nextPlays,
    winner,
    points,
  };
  const completedTricks = [...state.completedTricks, finished];

  if (completedTricks.length === 12) {
    return finalizeDoko(
      {
        ...state,
        hands: nextHands,
        revealedTeams: nextRevealed,
        currentTrick: null,
      },
      completedTricks,
    );
  }

  return {
    ...state,
    hands: nextHands,
    revealedTeams: nextRevealed,
    completedTricks,
    currentTrick: {
      index: completedTricks.length,
      leader: winner,
      plays: [],
    },
  };
}
