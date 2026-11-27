import { describe, expect, it } from 'vitest';
import { createDeck, calculateHandPoints } from '../deck';
import { CLASSIC_TIERS, GOWILD_TIERS, TEAM2V2_TIERS, DEFAULT_CUSTOM_CONFIG } from '../presets';
import {
  callUno,
  canPlayCard,
  catchUnoViolation,
  drawAction,
  finishByTimer,
  playCard,
  resolveWild4Challenge,
  startMatch,
} from '../rules';
import { GameState, UnoCard } from '../types';

const deterministicRng = () => 0.42;

const card = (id: string, color: UnoCard['color'], value: UnoCard['value']): UnoCard => ({
  id,
  color,
  value,
});

function makeBaseState(overrides?: Partial<GameState>): GameState {
  const base = startMatch(
    CLASSIC_TIERS[0].config,
    { name: 'Tester', avatar: '😎', coins: 2500 },
    deterministicRng
  );
  return {
    ...base,
    ...overrides,
  };
}

describe('Deck & Points', () => {
  it('creates an exact 108-card standard classic deck', () => {
    const deck = createDeck(false, false);
    expect(deck).toHaveLength(108);
  });

  it('creates a larger Go Wild deck with Discard All cards', () => {
    const deck = createDeck(true, true);
    const discardAllCount = deck.filter((c) => c.value === 'discard_all').length;
    expect(discardAllCount).toBe(8);
    expect(deck.length).toBeGreaterThan(108);
  });

  it('scores hands using official UNO card values', () => {
    const hand = [
      card('1', 'red', '5'),
      card('2', 'blue', 'skip'),
      card('3', 'green', 'discard_all'),
      card('4', 'wild', 'wild4'),
    ];
    expect(calculateHandPoints(hand)).toBe(5 + 20 + 30 + 50);
  });
});

describe('Core UNO Rules', () => {
  it('deals 7 cards per player and starts cleanly', () => {
    const state = makeBaseState();
    expect(state.players.every((p) => p.hand.length === 7)).toBe(true);
    expect(state.discardPile).toHaveLength(1);
    expect(state.currentTurn).toBe(0);
  });

  it('handles Skip and Reverse direction flips accurately', () => {
    let state = makeBaseState({
      activeColor: 'red',
      discardPile: [card('top', 'red', '3')],
    });
    state.players[0].hand = [card('s1', 'red', 'skip'), card('n1', 'red', '9')];
    state = playCard(state, 0, 's1', undefined, undefined, deterministicRng);
    expect(state.currentTurn).toBe(2); // seat 1 skipped!

    state.players[2].hand = [card('r1', 'red', 'reverse'), card('n2', 'blue', '4')];
    state = playCard(state, 2, 'r1', undefined, undefined, deterministicRng);
    expect(state.direction).toBe(-1);
    expect(state.currentTurn).toBe(1); // reversed from 2 -> 1
  });

  it('supports stacking +2 and +4 in Go Wild without allowing +2 on +4', () => {
    let state = makeBaseState({
      config: GOWILD_TIERS[0].config,
      activeColor: 'green',
      discardPile: [card('top', 'green', '5')],
    });
    state.players[0].hand = [card('d1', 'green', 'draw2'), card('x1', 'red', '1')];
    state.players[1].hand = [card('d2', 'yellow', 'draw2'), card('x2', 'blue', '2')];
    state.players[2].hand = [card('w4', 'wild', 'wild4'), card('x3', 'green', '7')];
    state.players[3].hand = [card('d3', 'red', 'draw2'), card('x4', 'red', '8')];

    // Seat 0 plays +2 -> pendingDraw = 2
    state = playCard(state, 0, 'd1', undefined, undefined, deterministicRng);
    expect(state.pendingDraw).toBe(2);
    expect(state.pendingDrawType).toBe('draw2');
    expect(state.currentTurn).toBe(1);

    // Seat 1 stacks +2 -> pendingDraw = 4
    expect(canPlayCard(state.players[1].hand[1], state)).toBe(false);
    state = playCard(state, 1, 'd2', undefined, undefined, deterministicRng);
    expect(state.pendingDraw).toBe(4);
    expect(state.currentTurn).toBe(2);

    // Seat 2 stacks Wild +4 -> pendingDraw = 8, type becomes wild4
    state = playCard(state, 2, 'w4', 'red', undefined, deterministicRng);
    expect(state.pendingDraw).toBe(8);
    expect(state.pendingDrawType).toBe('wild4');
    expect(state.currentTurn).toBe(3);

    // Seat 3 cannot stack +2 on top of +4!
    expect(canPlayCard(state.players[3].hand[0], state)).toBe(false);
    state = drawAction(state, 3, deterministicRng);
    expect(state.players[3].hand).toHaveLength(10); // 2 + 8 drawn
    expect(state.pendingDraw).toBe(0);
    expect(state.currentTurn).toBe(0);
  });

  it('discards all matching colored cards cleanly with Discard All', () => {
    let state = makeBaseState({
      config: GOWILD_TIERS[0].config,
      activeColor: 'blue',
      discardPile: [card('top', 'blue', '2')],
    });
    state.players[0].hand = [
      card('da', 'blue', 'discard_all'),
      card('b1', 'blue', 'skip'),
      card('b2', 'blue', '9'),
      card('r1', 'red', '5'),
    ];
    state = playCard(state, 0, 'da', undefined, undefined, deterministicRng);

    // Remaining hand should only contain red 5, and turn advances just 1 step (no extra skip triggered!)
    expect(state.players[0].hand).toEqual([card('r1', 'red', '5')]);
    expect(state.currentTurn).toBe(1);
    expect(state.discardPile[state.discardPile.length - 1].id).toBe('da');
  });

  it('resolves Wild Draw 4 Challenge accurately for both bluff and honest plays', () => {
    // Bluff scenario: offender holds a matching red card
    let bluffState = makeBaseState({
      activeColor: 'red',
      discardPile: [card('top', 'red', '4')],
    });
    bluffState.players[0].hand = [card('w4', 'wild', 'wild4'), card('r9', 'red', '9')];
    bluffState.players[1].hand = [card('b1', 'blue', '1'), card('b2', 'blue', '2')];

    bluffState = playCard(bluffState, 0, 'w4', 'blue', undefined, deterministicRng);
    expect(bluffState.phase).toBe('awaiting_challenge');
    expect(bluffState.pendingChallenge?.wasBluff).toBe(true);

    const caught = resolveWild4Challenge(bluffState, true, deterministicRng);
    expect(caught.phase).toBe('playing');
    expect(caught.players[0].hand).toHaveLength(5); // 1 + 4 penalty
    expect(caught.currentTurn).toBe(1); // target keeps turn!

    // Honest scenario: offender has NO red card
    let honestState = makeBaseState({
      activeColor: 'red',
      discardPile: [card('top', 'red', '4')],
    });
    honestState.players[0].hand = [card('w4', 'wild', 'wild4'), card('g9', 'green', '9')];
    honestState.players[1].hand = [card('b1', 'blue', '1'), card('b2', 'blue', '2')];

    honestState = playCard(honestState, 0, 'w4', 'green', undefined, deterministicRng);
    expect(honestState.pendingChallenge?.wasBluff).toBe(false);

    const failed = resolveWild4Challenge(honestState, true, deterministicRng);
    expect(failed.players[1].hand).toHaveLength(8); // 2 + 6 penalty
    expect(failed.currentTurn).toBe(2); // target loses turn!
  });

  it('enforces UNO call protection and +2 catch penalties', () => {
    let state = makeBaseState({
      activeColor: 'yellow',
      discardPile: [card('top', 'yellow', '1')],
    });
    state.players[0].hand = [card('y2', 'yellow', '2'), card('g5', 'green', '5')];

    // Play without calling UNO -> vulnerable to catch
    state = playCard(state, 0, 'y2', undefined, undefined, deterministicRng);
    expect(state.players[0].unoSafe).toBe(false);
    state = catchUnoViolation(state, 1, 0, deterministicRng);
    expect(state.players[0].hand).toHaveLength(3);

    // Calling UNO before dropping to 1 card protects player
    state.currentTurn = 0;
    state.players[0].hand = [card('y3', 'yellow', '3'), card('g6', 'green', '6')];
    state = callUno(state, 0);
    state = playCard(state, 0, 'y3', undefined, undefined, deterministicRng);
    expect(state.players[0].unoSafe).toBe(true);
    const afterAttempt = catchUnoViolation(state, 1, 0, deterministicRng);
    expect(afterAttempt.players[0].hand).toHaveLength(1);
  });

  it('handles 7 swap and 0 rotate in 7-0 custom mode', () => {
    let state = makeBaseState({
      config: DEFAULT_CUSTOM_CONFIG,
      activeColor: 'red',
      discardPile: [card('top', 'red', '5')],
    });
    state.players[0].hand = [card('r7', 'red', '7'), card('b1', 'blue', '1')];
    state.players[1].hand = [card('g9', 'green', '9')];
    state.players[2].hand = [card('y2', 'yellow', '2'), card('y3', 'yellow', '3')];
    state.players[3].hand = [card('r4', 'red', '4')];

    state = playCard(state, 0, 'r7', undefined, 2, deterministicRng);
    expect(state.players[0].hand).toEqual([card('y2', 'yellow', '2'), card('y3', 'yellow', '3')]);
    expect(state.players[2].hand).toEqual([card('b1', 'blue', '1')]);

    // Now test 0 rotate clockwise from seat 1
    state.players[1].hand = [card('g0', 'green', '0'), card('g8', 'green', '8')];
    state.discardPile = [card('top2', 'green', '3')];
    state.activeColor = 'green';
    state.currentTurn = 1;
    state = playCard(state, 1, 'g0', undefined, undefined, deterministicRng);
    // Direction is +1: 0->1, 1->2, 2->3, 3->0
    expect(state.players[2].hand).toEqual([card('g8', 'green', '8')]);
    expect(state.players[3].hand).toEqual([card('b1', 'blue', '1')]);
    expect(state.players[0].hand).toEqual([card('r4', 'red', '4')]);
  });

  it('awards team victory in 2v2 mode when partner empties hand or wins on timer', () => {
    let state = makeBaseState({
      config: TEAM2V2_TIERS[0].config,
      activeColor: 'red',
      discardPile: [card('top', 'red', '1')],
      currentTurn: 2,
    });
    state.players[2].team = 0;
    state.players[2].hand = [card('r9', 'red', '9')]; // Partner wins!

    const won = playCard(state, 2, 'r9', undefined, undefined, deterministicRng);
    expect(won.phase).toBe('ended');
    expect(won.result?.winningTeam).toBe(0);
    expect(won.result?.humanWon).toBe(true);

    // Timer tie-break checks combined team points
    const timerState = makeBaseState({
      config: TEAM2V2_TIERS[0].config,
    });
    timerState.players[0].hand = [card('a', 'red', '1')];
    timerState.players[2].team = 0;
    timerState.players[2].hand = [card('b', 'blue', '2')]; // Team 0 = 3 pts
    timerState.players[1].hand = [card('c', 'wild', 'wild4')]; // 50 pts
    timerState.players[3].hand = [card('d', 'green', '5')]; // Team 1 = 55 pts

    const ended = finishByTimer(timerState);
    expect(ended.result?.humanWon).toBe(true);
    expect(ended.result?.winningTeam).toBe(0);
  });
});
