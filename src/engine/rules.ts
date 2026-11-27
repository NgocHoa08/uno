import {
  CARD_COLORS,
  calculateHandPoints,
  createDeck,
  shuffleCards,
} from './deck';
import { BOT_ROSTER } from './presets';
import {
  CardColor,
  GameEvent,
  GameState,
  MatchResult,
  Player,
  PlayerScoreSummary,
  RuleConfig,
  UnoCard,
} from './types';

type Seat = 0 | 1 | 2 | 3;

export function nextSeatIndex(seat: Seat, direction: 1 | -1, steps = 1): Seat {
  return ((((seat + direction * steps) % 4) + 4) % 4) as Seat;
}

export function hasMatchingColor(hand: readonly UnoCard[], color: CardColor): boolean {
  return hand.some((card) => card.color === color);
}

export function canPlayCard(card: UnoCard, state: GameState): boolean {
  if (state.phase !== 'playing') return false;

  if (state.drawnPlayableCardId !== null) {
    return card.id === state.drawnPlayableCardId;
  }

  if (state.pendingDraw > 0) {
    if (!state.config.allowStacking) return false;
    if (state.pendingDrawType === 'draw2') {
      return card.value === 'draw2' || card.value === 'wild4';
    }
    if (state.pendingDrawType === 'wild4') {
      return card.value === 'wild4';
    }
    return false;
  }

  if (card.color === 'wild') return true;
  if (card.color === state.activeColor) return true;

  const topCard = state.discardPile[state.discardPile.length - 1];
  return topCard ? card.value === topCard.value : false;
}

export function getPlayableCardIds(state: GameState, seat: Seat): Set<string> {
  if (state.currentTurn !== seat || state.phase !== 'playing') {
    return new Set();
  }
  const hand = state.players[seat].hand;
  const playable = new Set<string>();
  for (const card of hand) {
    if (canPlayCard(card, state)) {
      playable.add(card.id);
    }
  }
  return playable;
}

function drawFromDeck(
  drawPile: UnoCard[],
  discardPile: UnoCard[],
  count: number,
  rng: () => number
): { drawn: UnoCard[]; drawPile: UnoCard[]; discardPile: UnoCard[] } {
  let nextDraw = [...drawPile];
  let nextDiscard = [...discardPile];
  const drawn: UnoCard[] = [];

  for (let i = 0; i < count; i++) {
    if (nextDraw.length === 0) {
      if (nextDiscard.length <= 1) break;
      const top = nextDiscard[nextDiscard.length - 1];
      const recycled = shuffleCards(nextDiscard.slice(0, -1), rng);
      nextDraw = recycled;
      nextDiscard = [top];
    }
    const card = nextDraw.pop();
    if (!card) break;
    drawn.push(card);
  }

  return { drawn, drawPile: nextDraw, discardPile: nextDiscard };
}

function appendEvent(
  state: GameState,
  eventWithoutId: Omit<GameEvent, 'id'>
): { eventCounter: number; lastEvent: GameEvent; recentEvents: GameEvent[] } {
  const nextId = state.eventCounter + 1;
  const event: GameEvent = { id: nextId, ...eventWithoutId };
  return {
    eventCounter: nextId,
    lastEvent: event,
    recentEvents: [event, ...state.recentEvents].slice(0, 8),
  };
}

function buildMatchResult(
  state: GameState,
  reason: 'empty_hand' | 'time_up',
  forcedWinnerSeat?: Seat
): MatchResult {
  const { config, players } = state;

  let winnerSeat: Seat = forcedWinnerSeat ?? 0;
  let winningTeam: 0 | 1 | null = null;

  if (reason === 'time_up') {
    if (config.is2v2) {
      const team0Pts = calculateHandPoints(players[0].hand) + calculateHandPoints(players[2].hand);
      const team1Pts = calculateHandPoints(players[1].hand) + calculateHandPoints(players[3].hand);
      if (team0Pts === team1Pts) {
        const team0Cards = players[0].hand.length + players[2].hand.length;
        const team1Cards = players[1].hand.length + players[3].hand.length;
        winningTeam = team0Cards <= team1Cards ? 0 : 1;
      } else {
        winningTeam = team0Pts < team1Pts ? 0 : 1;
      }
      winnerSeat = winningTeam === 0 ? 0 : 1;
    } else {
      let bestSeat: Seat = 0;
      let bestPts = Infinity;
      let bestCount = Infinity;
      for (const p of players) {
        const pts = calculateHandPoints(p.hand);
        if (pts < bestPts || (pts === bestPts && p.hand.length < bestCount)) {
          bestPts = pts;
          bestCount = p.hand.length;
          bestSeat = p.seat;
        }
      }
      winnerSeat = bestSeat;
    }
  } else if (config.is2v2) {
    winningTeam = players[winnerSeat].team;
  }

  const totalLoserPoints = players.reduce((acc, p) => {
    const isWin = config.is2v2 ? p.team === winningTeam : p.seat === winnerSeat;
    return isWin ? acc : acc + calculateHandPoints(p.hand);
  }, 0);

  const entry = config.entryCost;
  const mult = config.multiplier;
  const baseWinNet = entry > 0 ? entry * 2 : 80;
  const winnerNetGain = baseWinNet + totalLoserPoints * mult * 2;
  const loserNetLoss = entry > 0 ? -entry : 0;

  const summaries: PlayerScoreSummary[] = players.map((p) => {
    const isWinner = config.is2v2 ? p.team === winningTeam : p.seat === winnerSeat;
    const points = calculateHandPoints(p.hand);
    return {
      seat: p.seat,
      name: p.name,
      avatar: p.avatar,
      team: p.team,
      isHuman: p.isHuman,
      cardsLeft: p.hand.length,
      points,
      isWinner,
      coinsDelta: isWinner ? winnerNetGain : loserNetLoss,
    };
  });

  const humanSummary = summaries[0];
  return {
    reason,
    winnerSeat,
    winningTeam,
    humanWon: humanSummary.isWinner,
    humanCoinsDelta: humanSummary.coinsDelta,
    xpEarned: humanSummary.isWinner ? 120 + mult * 30 : 40,
    summaries,
  };
}

export function startMatch(
  config: RuleConfig,
  humanProfile: { name: string; avatar: string; coins: number },
  rng: () => number = Math.random
): GameState {
  const bots = shuffleCards(BOT_ROSTER, rng).slice(0, 3);
  let deck = shuffleCards(createDeck(config.goWildDeck, config.allowDiscardAll), rng);

  const hands: [UnoCard[], UnoCard[], UnoCard[], UnoCard[]] = [[], [], [], []];
  for (let round = 0; round < 7; round++) {
    for (let s = 0; s < 4; s++) {
      const card = deck.pop();
      if (card) hands[s].push(card);
    }
  }

  // Flip a starting number card so Turn 1 starts fairly on a clear color & number
  const isNumberCard = (c: UnoCard) => c.color !== 'wild' && /^[0-9]$/.test(c.value);
  let starterIndex = deck.findIndex(isNumberCard);
  if (starterIndex === -1) {
    starterIndex = deck.length - 1;
  }
  const [starterCard] = deck.splice(starterIndex, 1);
  deck = shuffleCards(deck, rng);

  const activeColor: CardColor =
    starterCard.color === 'wild'
      ? CARD_COLORS[Math.floor(rng() * CARD_COLORS.length)]
      : starterCard.color;

  const players: [Player, Player, Player, Player] = [
    {
      id: 'human',
      seat: 0,
      name: humanProfile.name || 'You',
      avatar: humanProfile.avatar || '😎',
      isHuman: true,
      team: 0,
      hand: hands[0],
      unoSafe: false,
      coins: humanProfile.coins,
    },
    {
      id: 'bot_1',
      seat: 1,
      name: bots[0].name,
      avatar: bots[0].avatar,
      isHuman: false,
      team: 1,
      hand: hands[1],
      unoSafe: false,
      coins: 1500 + Math.floor(rng() * 4500),
    },
    {
      id: 'bot_2',
      seat: 2,
      name: config.is2v2 ? `${bots[1].name} ★` : bots[1].name,
      avatar: bots[1].avatar,
      isHuman: false,
      team: config.is2v2 ? 0 : 1,
      hand: hands[2],
      unoSafe: false,
      coins: 1500 + Math.floor(rng() * 4500),
    },
    {
      id: 'bot_3',
      seat: 3,
      name: bots[2].name,
      avatar: bots[2].avatar,
      isHuman: false,
      team: 1,
      hand: hands[3],
      unoSafe: false,
      coins: 1500 + Math.floor(rng() * 4500),
    },
  ];

  return {
    id: `match_${Date.now()}_${Math.floor(rng() * 10000)}`,
    config,
    phase: 'playing',
    players,
    drawPile: deck,
    discardPile: [starterCard],
    activeColor,
    direction: 1,
    currentTurn: 0,
    pendingDraw: 0,
    pendingDrawType: null,
    pendingChallenge: null,
    drawnPlayableCardId: null,
    turnTimeRemaining: config.turnDurationSec,
    matchTimeRemaining: config.matchDurationSec,
    eventCounter: 0,
    lastEvent: null,
    recentEvents: [],
    result: null,
  };
}

export function playCard(
  state: GameState,
  seat: Seat,
  cardId: string,
  chosenColor?: CardColor,
  swapTargetSeat?: Seat,
  rng: () => number = Math.random
): GameState {
  if (state.phase !== 'playing' || state.currentTurn !== seat) return state;

  const actor = state.players[seat];
  const cardIndex = actor.hand.findIndex((c) => c.id === cardId);
  if (cardIndex === -1) return state;

  const card = actor.hand[cardIndex];
  if (!canPlayCard(card, state)) return state;

  const prevActiveColor = state.activeColor;
  const remainingHandBeforeDiscardAll = actor.hand.filter((c) => c.id !== cardId);
  const hadColorBeforeWild4 = hasMatchingColor(remainingHandBeforeDiscardAll, prevActiveColor);

  let nextHand = [...remainingHandBeforeDiscardAll];
  let extraDiscards: UnoCard[] = [];

  if (card.value === 'discard_all' && card.color !== 'wild') {
    extraDiscards = nextHand.filter((c) => c.color === card.color);
    nextHand = nextHand.filter((c) => c.color !== card.color);
  }

  let nextDiscardPile = [...state.discardPile, ...extraDiscards, card];
  let nextDrawPile = [...state.drawPile];

  const nextColor: CardColor =
    card.color === 'wild'
      ? chosenColor ?? CARD_COLORS[Math.floor(rng() * CARD_COLORS.length)]
      : card.color;

  const updatedPlayers = state.players.map((p) => ({ ...p, hand: [...p.hand] })) as [
    Player,
    Player,
    Player,
    Player,
  ];
  updatedPlayers[seat].hand = nextHand;
  updatedPlayers[seat].unoSafe = nextHand.length === 1 ? updatedPlayers[seat].unoSafe : false;

  // Check immediate win by emptying hand
  if (nextHand.length === 0) {
    // Official UNO: if final card is +2 or +4, next player draws those cards before scoring
    if (card.value === 'draw2' || card.value === 'wild4') {
      const victimSeat = nextSeatIndex(seat, state.direction, 1);
      const bonusCount = card.value === 'wild4' ? 4 : 2;
      const res = drawFromDeck(nextDrawPile, nextDiscardPile, bonusCount, rng);
      nextDrawPile = res.drawPile;
      nextDiscardPile = res.discardPile;
      updatedPlayers[victimSeat].hand = [...updatedPlayers[victimSeat].hand, ...res.drawn];
    }

    const baseState: GameState = {
      ...state,
      players: updatedPlayers,
      drawPile: nextDrawPile,
      discardPile: nextDiscardPile,
      activeColor: nextColor,
      drawnPlayableCardId: null,
    };

    const ev = appendEvent(baseState, {
      type: 'win',
      actorSeat: seat,
      label: `${actor.name} wins!`,
      color: nextColor,
    });

    const result = buildMatchResult(baseState, 'empty_hand', seat);
    return {
      ...baseState,
      ...ev,
      phase: 'ended',
      result,
    };
  }

  // Handle 7-0 rules when hand still has cards
  let nextDirection = state.direction;
  let nextTurn = nextSeatIndex(seat, nextDirection, 1);
  let nextPendingDraw = state.pendingDraw;
  let nextPendingDrawType = state.pendingDrawType;
  let nextPhase: GameState['phase'] = 'playing';
  let nextPendingChallenge: GameState['pendingChallenge'] = null;
  let eventMeta: Omit<GameEvent, 'id'> = {
    type: 'play',
    actorSeat: seat,
    label: `${actor.name} played ${card.value.toUpperCase()}`,
    color: nextColor,
  };

  if (card.value === 'discard_all') {
    const dumpedCount = 1 + extraDiscards.length;
    eventMeta = {
      type: 'discard_all',
      actorSeat: seat,
      label: `DISCARD ALL ×${dumpedCount}!`,
      color: nextColor,
      count: dumpedCount,
    };
  } else if (state.config.allowSevenZero && card.value === '7') {
    const validTargets = ([0, 1, 2, 3] as Seat[]).filter((s) =>
      state.config.is2v2 ? updatedPlayers[s].team !== updatedPlayers[seat].team : s !== seat
    );
    const fallbackTarget = validTargets.sort(
      (a, b) => updatedPlayers[a].hand.length - updatedPlayers[b].hand.length
    )[0];
    const target =
      swapTargetSeat !== undefined && swapTargetSeat !== seat ? swapTargetSeat : fallbackTarget;

    const myHand = updatedPlayers[seat].hand;
    updatedPlayers[seat].hand = updatedPlayers[target].hand;
    updatedPlayers[target].hand = myHand;
    updatedPlayers[seat].unoSafe = false;
    updatedPlayers[target].unoSafe = false;

    eventMeta = {
      type: 'swap',
      actorSeat: seat,
      targetSeat: target,
      label: `7 SWAP! ${updatedPlayers[seat].name} ↔ ${updatedPlayers[target].name}`,
      color: nextColor,
    };
  } else if (state.config.allowSevenZero && card.value === '0') {
    const savedHands = [
      updatedPlayers[0].hand,
      updatedPlayers[1].hand,
      updatedPlayers[2].hand,
      updatedPlayers[3].hand,
    ];
    for (const s of [0, 1, 2, 3] as Seat[]) {
      const receiver = nextSeatIndex(s, nextDirection, 1);
      updatedPlayers[receiver].hand = savedHands[s];
      updatedPlayers[receiver].unoSafe = false;
    }
    eventMeta = {
      type: 'rotate',
      actorSeat: seat,
      label: `0 ROTATE HANDS!`,
      color: nextColor,
    };
  } else if (card.value === 'skip') {
    const skippedSeat = nextSeatIndex(seat, nextDirection, 1);
    nextTurn = nextSeatIndex(seat, nextDirection, 2);
    eventMeta = {
      type: 'skip',
      actorSeat: seat,
      targetSeat: skippedSeat,
      label: `SKIP ${updatedPlayers[skippedSeat].name}!`,
      color: nextColor,
    };
  } else if (card.value === 'reverse') {
    nextDirection = (state.direction * -1) as 1 | -1;
    nextTurn = nextSeatIndex(seat, nextDirection, 1);
    eventMeta = {
      type: 'reverse',
      actorSeat: seat,
      label: `REVERSE!`,
      color: nextColor,
    };
  } else if (card.value === 'draw2') {
    if (state.config.allowStacking) {
      nextPendingDraw = state.pendingDraw + 2;
      nextPendingDrawType = 'draw2';
      eventMeta = {
        type: 'stack',
        actorSeat: seat,
        label: `STACK +${nextPendingDraw}!`,
        color: nextColor,
        count: nextPendingDraw,
      };
    } else {
      const victimSeat = nextSeatIndex(seat, nextDirection, 1);
      const res = drawFromDeck(nextDrawPile, nextDiscardPile, 2, rng);
      nextDrawPile = res.drawPile;
      nextDiscardPile = res.discardPile;
      updatedPlayers[victimSeat].hand = [...updatedPlayers[victimSeat].hand, ...res.drawn];
      updatedPlayers[victimSeat].unoSafe = false;
      nextTurn = nextSeatIndex(seat, nextDirection, 2);
      eventMeta = {
        type: 'draw',
        actorSeat: seat,
        targetSeat: victimSeat,
        label: `${updatedPlayers[victimSeat].name} +2!`,
        color: nextColor,
        count: 2,
      };
    }
  } else if (card.value === 'wild4') {
    if (state.pendingDraw > 0 || (state.config.allowStacking && !state.config.allowChallengeWild4)) {
      nextPendingDraw = state.pendingDraw + 4;
      nextPendingDrawType = 'wild4';
      eventMeta = {
        type: 'stack',
        actorSeat: seat,
        label: `WILD STACK +${nextPendingDraw}!`,
        color: nextColor,
        count: nextPendingDraw,
      };
    } else if (state.config.allowChallengeWild4) {
      const targetSeat = nextSeatIndex(seat, nextDirection, 1);
      nextPhase = 'awaiting_challenge';
      nextTurn = targetSeat;
      nextPendingChallenge = {
        offenderSeat: seat,
        targetSeat,
        prevColor: prevActiveColor,
        wasBluff: hadColorBeforeWild4,
        offenderHandSnapshot: remainingHandBeforeDiscardAll,
      };
      eventMeta = {
        type: 'play',
        actorSeat: seat,
        targetSeat,
        label: `WILD +4 on ${updatedPlayers[targetSeat].name}!`,
        color: nextColor,
        count: 4,
      };
    } else {
      const victimSeat = nextSeatIndex(seat, nextDirection, 1);
      const res = drawFromDeck(nextDrawPile, nextDiscardPile, 4, rng);
      nextDrawPile = res.drawPile;
      nextDiscardPile = res.discardPile;
      updatedPlayers[victimSeat].hand = [...updatedPlayers[victimSeat].hand, ...res.drawn];
      updatedPlayers[victimSeat].unoSafe = false;
      nextTurn = nextSeatIndex(seat, nextDirection, 2);
      eventMeta = {
        type: 'draw',
        actorSeat: seat,
        targetSeat: victimSeat,
        label: `${updatedPlayers[victimSeat].name} +4!`,
        color: nextColor,
        count: 4,
      };
    }
  }

  const nextState: GameState = {
    ...state,
    phase: nextPhase,
    players: updatedPlayers,
    drawPile: nextDrawPile,
    discardPile: nextDiscardPile,
    activeColor: nextColor,
    direction: nextDirection,
    currentTurn: nextTurn,
    pendingDraw: nextPendingDraw,
    pendingDrawType: nextPendingDrawType,
    pendingChallenge: nextPendingChallenge,
    drawnPlayableCardId: null,
    turnTimeRemaining: state.config.turnDurationSec,
  };

  return {
    ...nextState,
    ...appendEvent(nextState, eventMeta),
  };
}

export function drawAction(
  state: GameState,
  seat: Seat,
  rng: () => number = Math.random
): GameState {
  if (state.phase !== 'playing' || state.currentTurn !== seat) return state;
  if (state.drawnPlayableCardId !== null) return state;

  const updatedPlayers = state.players.map((p) => ({ ...p, hand: [...p.hand] })) as [
    Player,
    Player,
    Player,
    Player,
  ];
  const actor = updatedPlayers[seat];

  // Accepting a pending draw stack
  if (state.pendingDraw > 0) {
    const count = state.pendingDraw;
    const res = drawFromDeck(state.drawPile, state.discardPile, count, rng);
    actor.hand = [...actor.hand, ...res.drawn];
    actor.unoSafe = false;

    const nextState: GameState = {
      ...state,
      players: updatedPlayers,
      drawPile: res.drawPile,
      discardPile: res.discardPile,
      pendingDraw: 0,
      pendingDrawType: null,
      currentTurn: nextSeatIndex(seat, state.direction, 1),
      turnTimeRemaining: state.config.turnDurationSec,
    };

    return {
      ...nextState,
      ...appendEvent(nextState, {
        type: 'draw',
        actorSeat: seat,
        label: `${actor.name} drew +${res.drawn.length}!`,
        count: res.drawn.length,
      }),
    };
  }

  // Normal draw (1 card or draw until playable)
  let nextDrawPile = [...state.drawPile];
  let nextDiscardPile = [...state.discardPile];
  const drawnCards: UnoCard[] = [];
  let playableId: string | null = null;

  const maxDraw = state.config.drawUntilPlayable
    ? Math.max(1, nextDrawPile.length + nextDiscardPile.length - 1)
    : 1;

  for (let i = 0; i < maxDraw; i++) {
    const res = drawFromDeck(nextDrawPile, nextDiscardPile, 1, rng);
    nextDrawPile = res.drawPile;
    nextDiscardPile = res.discardPile;
    if (res.drawn.length === 0) break;
    const card = res.drawn[0];
    drawnCards.push(card);
    if (canPlayCard(card, state)) {
      playableId = card.id;
      break;
    }
  }

  actor.hand = [...actor.hand, ...drawnCards];
  actor.unoSafe = false;

  const nextState: GameState = {
    ...state,
    players: updatedPlayers,
    drawPile: nextDrawPile,
    discardPile: nextDiscardPile,
    drawnPlayableCardId: playableId,
    currentTurn: playableId ? seat : nextSeatIndex(seat, state.direction, 1),
    turnTimeRemaining: playableId ? state.turnTimeRemaining : state.config.turnDurationSec,
  };

  return {
    ...nextState,
    ...appendEvent(nextState, {
      type: 'draw',
      actorSeat: seat,
      label:
        drawnCards.length > 1
          ? `${actor.name} drew ${drawnCards.length}`
          : `${actor.name} drew a card`,
      count: drawnCards.length,
    }),
  };
}

export function passAfterDraw(state: GameState, seat: Seat): GameState {
  if (state.phase !== 'playing' || state.currentTurn !== seat) return state;
  if (state.drawnPlayableCardId === null) return state;

  return {
    ...state,
    drawnPlayableCardId: null,
    currentTurn: nextSeatIndex(seat, state.direction, 1),
    turnTimeRemaining: state.config.turnDurationSec,
  };
}

export function resolveWild4Challenge(
  state: GameState,
  doChallenge: boolean,
  rng: () => number = Math.random
): GameState {
  if (state.phase !== 'awaiting_challenge' || !state.pendingChallenge) return state;

  const { offenderSeat, targetSeat, wasBluff } = state.pendingChallenge;
  const updatedPlayers = state.players.map((p) => ({ ...p, hand: [...p.hand] })) as [
    Player,
    Player,
    Player,
    Player,
  ];

  let nextDrawPile = [...state.drawPile];
  let nextDiscardPile = [...state.discardPile];
  let nextTurn: Seat;
  let eventMeta: Omit<GameEvent, 'id'>;

  if (!doChallenge) {
    const res = drawFromDeck(nextDrawPile, nextDiscardPile, 4, rng);
    nextDrawPile = res.drawPile;
    nextDiscardPile = res.discardPile;
    updatedPlayers[targetSeat].hand = [...updatedPlayers[targetSeat].hand, ...res.drawn];
    updatedPlayers[targetSeat].unoSafe = false;
    nextTurn = nextSeatIndex(targetSeat, state.direction, 1);
    eventMeta = {
      type: 'draw',
      actorSeat: targetSeat,
      label: `${updatedPlayers[targetSeat].name} took +4`,
      count: 4,
    };
  } else if (wasBluff) {
    // Challenge succeeded! Offender cheated and draws 4; target gets their turn!
    const res = drawFromDeck(nextDrawPile, nextDiscardPile, 4, rng);
    nextDrawPile = res.drawPile;
    nextDiscardPile = res.discardPile;
    updatedPlayers[offenderSeat].hand = [...updatedPlayers[offenderSeat].hand, ...res.drawn];
    updatedPlayers[offenderSeat].unoSafe = false;
    nextTurn = targetSeat;
    eventMeta = {
      type: 'challenge_win',
      actorSeat: targetSeat,
      targetSeat: offenderSeat,
      label: `BLUFF CAUGHT! ${updatedPlayers[offenderSeat].name} +4!`,
      count: 4,
    };
  } else {
    // Challenge failed! Challenger draws 6 and loses turn!
    const res = drawFromDeck(nextDrawPile, nextDiscardPile, 6, rng);
    nextDrawPile = res.drawPile;
    nextDiscardPile = res.discardPile;
    updatedPlayers[targetSeat].hand = [...updatedPlayers[targetSeat].hand, ...res.drawn];
    updatedPlayers[targetSeat].unoSafe = false;
    nextTurn = nextSeatIndex(targetSeat, state.direction, 1);
    eventMeta = {
      type: 'challenge_fail',
      actorSeat: targetSeat,
      targetSeat: offenderSeat,
      label: `CHALLENGE FAILED! ${updatedPlayers[targetSeat].name} +6!`,
      count: 6,
    };
  }

  const nextState: GameState = {
    ...state,
    phase: 'playing',
    players: updatedPlayers,
    drawPile: nextDrawPile,
    discardPile: nextDiscardPile,
    pendingChallenge: null,
    currentTurn: nextTurn,
    turnTimeRemaining: state.config.turnDurationSec,
  };

  return {
    ...nextState,
    ...appendEvent(nextState, eventMeta),
  };
}

export function callUno(state: GameState, seat: Seat): GameState {
  if (state.phase === 'ended') return state;
  const player = state.players[seat];
  const canCallNow =
    player.hand.length === 1 || (player.hand.length === 2 && state.currentTurn === seat);
  if (!canCallNow || player.unoSafe) return state;

  const updatedPlayers = state.players.map((p) => ({ ...p })) as [
    Player,
    Player,
    Player,
    Player,
  ];
  updatedPlayers[seat].unoSafe = true;

  const nextState: GameState = {
    ...state,
    players: updatedPlayers,
  };

  return {
    ...nextState,
    ...appendEvent(nextState, {
      type: 'uno',
      actorSeat: seat,
      label: `${player.name}: UNO!!`,
    }),
  };
}

export function getCatchableSeats(state: GameState, bySeat: Seat): Seat[] {
  if (state.phase !== 'playing') return [];
  return ([0, 1, 2, 3] as Seat[]).filter((s) => {
    if (s === bySeat) return false;
    if (state.config.is2v2 && state.players[s].team === state.players[bySeat].team) return false;
    return state.players[s].hand.length === 1 && !state.players[s].unoSafe;
  });
}

export function catchUnoViolation(
  state: GameState,
  catcherSeat: Seat,
  targetSeat: Seat,
  rng: () => number = Math.random
): GameState {
  if (state.phase !== 'playing') return state;
  const target = state.players[targetSeat];
  if (target.hand.length !== 1 || target.unoSafe) return state;
  if (catcherSeat === targetSeat) return state;
  if (state.config.is2v2 && state.players[catcherSeat].team === target.team) return state;

  const res = drawFromDeck(state.drawPile, state.discardPile, 2, rng);
  const updatedPlayers = state.players.map((p) => ({ ...p, hand: [...p.hand] })) as [
    Player,
    Player,
    Player,
    Player,
  ];
  updatedPlayers[targetSeat].hand = [...updatedPlayers[targetSeat].hand, ...res.drawn];
  updatedPlayers[targetSeat].unoSafe = false;

  const nextState: GameState = {
    ...state,
    players: updatedPlayers,
    drawPile: res.drawPile,
    discardPile: res.discardPile,
  };

  return {
    ...nextState,
    ...appendEvent(nextState, {
      type: 'catch',
      actorSeat: catcherSeat,
      targetSeat,
      label: `CAUGHT ${target.name}! +2`,
      count: 2,
    }),
  };
}

export function handleTurnTimeout(state: GameState, rng: () => number = Math.random): GameState {
  if (state.phase === 'awaiting_challenge') {
    return resolveWild4Challenge(state, false, rng);
  }
  if (state.phase !== 'playing') return state;

  const seat = state.currentTurn;
  if (state.drawnPlayableCardId !== null) {
    return passAfterDraw(state, seat);
  }

  const afterDraw = drawAction(state, seat, rng);
  if (afterDraw.drawnPlayableCardId !== null && afterDraw.phase === 'playing') {
    return passAfterDraw(afterDraw, seat);
  }
  return afterDraw;
}

export function finishByTimer(state: GameState): GameState {
  if (state.phase === 'ended') return state;
  const result = buildMatchResult(state, 'time_up');
  const nextState: GameState = {
    ...state,
    phase: 'ended',
    matchTimeRemaining: 0,
    pendingChallenge: null,
    drawnPlayableCardId: null,
    result,
  };
  return {
    ...nextState,
    ...appendEvent(nextState, {
      type: 'timeout',
      actorSeat: result.winnerSeat,
      label: `TIME'S UP! Lowest points win!`,
    }),
  };
}
