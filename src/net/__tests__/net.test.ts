import { describe, expect, it } from 'vitest';
import { createInitialGameState } from '../../engine/stateMachine';
import { createInitialDokoState } from '../../games/doppelkopf/engine';
import { createInitialSchafkopfState } from '../../games/schafkopf/engine';
import {
  filterDokoStateForSeat,
  filterSchafkopfStateForSeat,
  filterSkatStateForSeat,
} from '../stateFilter';
import { generateRoomCode, isValidRoomCode, normalizeRoomCode } from '../types';

describe('P2P Raumcodes & Datenschutz-Filter', () => {
  it('generiert gültige 4-stellige alphanumerische Raumcodes ohne verwechselbare Zeichen', () => {
    for (let i = 0; i < 30; i++) {
      const code = generateRoomCode();
      expect(code).toHaveLength(4);
      expect(isValidRoomCode(code)).toBe(true);
      expect(code).not.toMatch(/[0O1IL]/);
    }
    expect(normalizeRoomCode(' ab-3x! ')).toBe('AB3X');
  });

  it('filterSkatStateForSeat verbirgt fremde Hände und den Skat zuverlässig', () => {
    const full = createInitialGameState(0, 42);
    const viewForSeat1 = filterSkatStateForSeat(full, 1);

    expect(viewForSeat1.hands[1]).toEqual(full.hands[1]);
    expect(viewForSeat1.hands[0]).toHaveLength(10);
    expect(viewForSeat1.hands[0][0].id).toMatch(/^hidden-/);
    expect(viewForSeat1.hands[2][0].id).toMatch(/^hidden-/);
    expect(viewForSeat1.skat[0].id).toMatch(/^hidden-/);
  });

  it('filterSchafkopfStateForSeat & filterDokoStateForSeat leaken keine fremden Karten', () => {
    const sk = createInitialSchafkopfState(0, 77);
    const skSeat2 = filterSchafkopfStateForSeat(sk, 2);
    expect(skSeat2.hands[2]).toEqual(sk.hands[2]);
    expect(skSeat2.hands[0][0].id).toMatch(/^hidden-/);
    expect(skSeat2.hands[1][0].id).toMatch(/^hidden-/);
    expect(skSeat2.hands[3][0].id).toMatch(/^hidden-/);

    const dk = createInitialDokoState(0, 88);
    const dkSeat3 = filterDokoStateForSeat(dk, 3);
    expect(dkSeat3.hands[3]).toEqual(dk.hands[3]);
    expect(dkSeat3.hands[0][0].id).toMatch(/^hidden-/);
    expect(dkSeat3.hands[1][0].id).toMatch(/^hidden-/);
    expect(dkSeat3.hands[2][0].id).toMatch(/^hidden-/);
  });
});
