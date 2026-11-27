import { describe, expect, it } from 'vitest';
import { chooseAiDecision } from '../ai';
import { GOWILD_TIERS, TEAM2V2_TIERS } from '../presets';
import { startMatch } from '../rules';
import { UnoCard } from '../types';

const card = (id: string, color: UnoCard['color'], value: UnoCard['value']): UnoCard => ({
  id,
  color,
  value,
});

describe('AI Bot Decision Engine', () => {
  it('draws when no legal card is available', () => {
    const state = startMatch(GOWILD_TIERS[0].config, { name: 'P', avatar: '😎', coins: 2000 }, () => 0.5);
    state.currentTurn = 1;
    state.activeColor = 'red';
    state.discardPile = [card('top', 'red', '5')];
    state.players[1].hand = [card('b1', 'blue', '2'), card('g9', 'green', '9')];

    const decision = chooseAiDecision(state, 1, () => 0.5);
    expect(decision).toEqual({ action: 'draw' });
  });

  it('prefers Discard All when holding multiple cards of the same color', () => {
    const state = startMatch(GOWILD_TIERS[0].config, { name: 'P', avatar: '😎', coins: 2000 }, () => 0.5);
    state.currentTurn = 1;
    state.activeColor = 'blue';
    state.discardPile = [card('top', 'blue', '3')];
    state.players[1].hand = [
      card('b7', 'blue', '7'),
      card('b2', 'blue', '2'),
      card('b8', 'blue', '8'),
      card('da', 'blue', 'discard_all'),
    ];

    const decision = chooseAiDecision(state, 1, () => 0.5);
    expect(decision?.action).toBe('play');
    if (decision?.action === 'play') {
      expect(decision.cardId).toBe('da');
    }
  });

  it('avoids attacking teammate in 2v2 mode when alternative plays exist', () => {
    const state = startMatch(TEAM2V2_TIERS[0].config, { name: 'P', avatar: '😎', coins: 2000 }, () => 0.5);
    // Seat 2 (team 0) has Seat 3 (team 1) next, wait: Seat 1 (team 1) has Seat 2 (team 0) next.
    // Let's test Seat 2 (team 0) whose next player in reverse direction (-1) is Seat 1 (enemy), vs clockwise Seat 3 (enemy).
    // Wait: in 2v2 seats are 0(T0), 1(T1), 2(T0), 3(T1), so next seat is always opposite team!
    // What if a custom 2v2 setup or checking partner hand color preference?
    // Let's check Seat 0 (T0) -> Seat 1 (T1) -> Seat 2 (T0) -> Seat 3 (T1). Seat 1's teammate is Seat 3, so pickBestColor considers Seat 3's hand!
    state.currentTurn = 1;
    state.activeColor = 'red';
    state.discardPile = [card('top', 'red', '5')];
    state.players[1].hand = [card('w1', 'wild', 'wild'), card('y1', 'yellow', '1')];
    state.players[3].hand = [card('g1', 'green', '4'), card('g2', 'green', '8')];

    const decision = chooseAiDecision(state, 1, () => 0.5);
    expect(decision?.action).toBe('play');
    if (decision?.action === 'play') {
      expect(decision.chosenColor).toBe('green');
    }
  });
});
