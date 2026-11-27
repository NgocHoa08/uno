export type CardColor = 'red' | 'blue' | 'green' | 'yellow';
export type AnyCardColor = CardColor | 'wild';

export type NumberValue = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9';
export type ActionValue = 'skip' | 'reverse' | 'draw2' | 'discard_all';
export type WildValue = 'wild' | 'wild4';
export type CardValue = NumberValue | ActionValue | WildValue;

export interface UnoCard {
  id: string;
  color: AnyCardColor;
  value: CardValue;
}

export type GameMode = 'classic' | 'gowild' | 'team2v2' | 'custom';

export interface RuleConfig {
  mode: GameMode;
  is2v2: boolean;
  goWildDeck: boolean;
  allowStacking: boolean;
  allowDiscardAll: boolean;
  allowSevenZero: boolean;
  allowChallengeWild4: boolean;
  drawUntilPlayable: boolean;
  matchDurationSec: number; // 180 = 3-minute Mattel163 quick match, 0 = unlimited
  turnDurationSec: number;
  entryCost: number;
  multiplier: 1 | 2 | 4 | 8;
}

export interface Player {
  id: string;
  seat: 0 | 1 | 2 | 3;
  name: string;
  avatar: string;
  isHuman: boolean;
  team: 0 | 1; // In 2v2: seats 0 & 2 are team 0; seats 1 & 3 are team 1.
  hand: UnoCard[];
  unoSafe: boolean;
  coins: number;
  lastReaction?: { emoji: string; ts: number };
}

export interface PendingChallenge {
  offenderSeat: 0 | 1 | 2 | 3;
  targetSeat: 0 | 1 | 2 | 3;
  prevColor: CardColor;
  wasBluff: boolean;
  offenderHandSnapshot: UnoCard[];
}

export interface GameEvent {
  id: number;
  type:
    | 'play'
    | 'draw'
    | 'skip'
    | 'reverse'
    | 'stack'
    | 'discard_all'
    | 'swap'
    | 'rotate'
    | 'uno'
    | 'catch'
    | 'challenge_win'
    | 'challenge_fail'
    | 'timeout'
    | 'win';
  actorSeat: number;
  targetSeat?: number;
  label: string;
  color?: CardColor;
  count?: number;
}

export type MatchPhase = 'playing' | 'awaiting_challenge' | 'ended';

export interface PlayerScoreSummary {
  seat: number;
  name: string;
  avatar: string;
  team: 0 | 1;
  isHuman: boolean;
  cardsLeft: number;
  points: number;
  isWinner: boolean;
  coinsDelta: number;
}

export interface MatchResult {
  reason: 'empty_hand' | 'time_up';
  winnerSeat: number;
  winningTeam: 0 | 1 | null;
  humanWon: boolean;
  humanCoinsDelta: number;
  xpEarned: number;
  summaries: PlayerScoreSummary[];
}

export interface GameState {
  id: string;
  config: RuleConfig;
  phase: MatchPhase;
  players: [Player, Player, Player, Player];
  drawPile: UnoCard[];
  discardPile: UnoCard[];
  activeColor: CardColor;
  direction: 1 | -1; // 1 = clockwise (0 -> 1 -> 2 -> 3), -1 = counter-clockwise
  currentTurn: 0 | 1 | 2 | 3;
  pendingDraw: number;
  pendingDrawType: 'draw2' | 'wild4' | null;
  pendingChallenge: PendingChallenge | null;
  drawnPlayableCardId: string | null;
  turnTimeRemaining: number;
  matchTimeRemaining: number;
  eventCounter: number;
  lastEvent: GameEvent | null;
  recentEvents: GameEvent[];
  result: MatchResult | null;
}
