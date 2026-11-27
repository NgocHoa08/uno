import { CARD_COLORS, getCardPoints } from './deck';
import { getPlayableCardIds, nextSeatIndex } from './rules';
import { CardColor, GameState, UnoCard } from './types';

type Seat = 0 | 1 | 2 | 3;

export type AiDecision =
  | {
      action: 'play';
      cardId: string;
      chosenColor: CardColor;
      swapTargetSeat?: Seat;
      callUnoFirst: boolean;
    }
  | { action: 'draw' }
  | { action: 'pass' }
  | { action: 'challenge'; doChallenge: boolean };

function pickBestColor(hand: readonly UnoCard[], teammateHand?: readonly UnoCard[]): CardColor {
  const scores: Record<CardColor, number> = { red: 0, blue: 0, green: 0, yellow: 0 };
  for (const c of hand) {
    if (c.color !== 'wild') {
      scores[c.color] += c.value === 'discard_all' ? 3 : 2;
    }
  }
  if (teammateHand) {
    for (const c of teammateHand) {
      if (c.color !== 'wild') {
        scores[c.color] += teammateHand.length <= 3 ? 2 : 1;
      }
    }
  }
  let best: CardColor = 'red';
  let bestScore = -1;
  for (const color of CARD_COLORS) {
    if (scores[color] > bestScore) {
      bestScore = scores[color];
      best = color;
    }
  }
  return best;
}

function chooseSwapTarget(state: GameState, seat: Seat): Seat {
  const myTeam = state.players[seat].team;
  const candidates = ([0, 1, 2, 3] as Seat[]).filter((s) =>
    state.config.is2v2 ? state.players[s].team !== myTeam : s !== seat
  );
  candidates.sort((a, b) => state.players[a].hand.length - state.players[b].hand.length);
  return candidates[0];
}

export function chooseAiDecision(
  state: GameState,
  seat: Seat,
  rng: () => number = Math.random
): AiDecision | null {
  if (state.phase === 'awaiting_challenge' && state.pendingChallenge?.targetSeat === seat) {
    const offender = state.players[state.pendingChallenge.offenderSeat];
    // Bots challenge more often if offender still holds many cards (likely bluffing)
    const bluffSuspicion = Math.min(0.65, 0.2 + offender.hand.length * 0.05);
    return { action: 'challenge', doChallenge: rng() < bluffSuspicion };
  }

  if (state.phase !== 'playing' || state.currentTurn !== seat) return null;

  const actor = state.players[seat];
  const playableIds = getPlayableCardIds(state, seat);

  if (state.drawnPlayableCardId !== null) {
    if (playableIds.has(state.drawnPlayableCardId)) {
      const card = actor.hand.find((c) => c.id === state.drawnPlayableCardId);
      if (card) {
        const teammate = state.config.is2v2
          ? state.players[nextSeatIndex(seat, state.direction, 2)]
          : undefined;
        return {
          action: 'play',
          cardId: card.id,
          chosenColor: pickBestColor(
            actor.hand.filter((c) => c.id !== card.id),
            teammate?.hand
          ),
          swapTargetSeat: card.value === '7' ? chooseSwapTarget(state, seat) : undefined,
          callUnoFirst: actor.hand.length === 2 && rng() < 0.82,
        };
      }
    }
    return { action: 'pass' };
  }

  const playableCards = actor.hand.filter((c) => playableIds.has(c.id));
  if (playableCards.length === 0) {
    return { action: 'draw' };
  }

  const nextSeat = nextSeatIndex(seat, state.direction, 1);
  const nextPlayer = state.players[nextSeat];
  const nextIsTeammate = state.config.is2v2 && nextPlayer.team === actor.team;
  const teammate = state.config.is2v2
    ? state.players[nextSeatIndex(seat, state.direction, 2)]
    : undefined;

  const scored = playableCards.map((card) => {
    let score = getCardPoints(card);
    const sameColorCount =
      card.color === 'wild' ? 0 : actor.hand.filter((c) => c.color === card.color).length;

    // Discard All is huge when holding multiple cards of that color
    if (card.value === 'discard_all') {
      score += sameColorCount * 35;
    }

    // In 2v2, avoid attacking your own teammate!
    if (nextIsTeammate) {
      if (card.value === 'skip' || card.value === 'draw2' || card.value === 'wild4') {
        score -= 120;
      }
      if (nextPlayer.hand.length <= 2 && card.color !== 'wild') {
        // Help teammate finish if they have matching color
        const teammateHasColor = nextPlayer.hand.some((c) => c.color === card.color);
        if (teammateHasColor) score += 45;
      }
    } else {
      // Opponent sits next: punish them when they are low on cards!
      if (nextPlayer.hand.length <= 2) {
        if (card.value === 'wild4') score += 95;
        if (card.value === 'draw2') score += 80;
        if (card.value === 'skip') score += 70;
        if (card.value === 'reverse') score += 35;
      }
    }

    // Prefer keeping Wilds as backup unless needed or dumping last cards
    if (card.value === 'wild' && actor.hand.length > 2) score -= 35;
    if (card.value === 'wild4' && actor.hand.length > 2) score -= 45;

    // In 7-0 mode, avoid playing 7 if we have FEWER cards than everyone else
    if (state.config.allowSevenZero && card.value === '7') {
      const target = chooseSwapTarget(state, seat);
      const diff = actor.hand.length - 1 - state.players[target].hand.length;
      score += diff * 22;
    }

    return { card, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const chosen = scored[0].card;
  const remaining = actor.hand.filter(
    (c) =>
      c.id !== chosen.id &&
      !(chosen.value === 'discard_all' && chosen.color !== 'wild' && c.color === chosen.color)
  );

  // Call UNO ~80% of the time before dropping to 1 card so human occasionally gets thrilling Catch!
  const willLeaveOne = remaining.length === 1;
  return {
    action: 'play',
    cardId: chosen.id,
    chosenColor: pickBestColor(remaining, teammate?.hand),
    swapTargetSeat: chosen.value === '7' ? chooseSwapTarget(state, seat) : undefined,
    callUnoFirst: willLeaveOne && rng() < 0.78,
  };
}
