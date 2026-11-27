import { RuleConfig } from './types';

export interface ModeTierOption {
  id: string;
  label: string;
  sublabel: string;
  config: RuleConfig;
}

export const CLASSIC_TIERS: ModeTierOption[] = [
  {
    id: 'classic_1x',
    label: 'Novice Table',
    sublabel: 'Entry 100 • 3:00 • Challenge +4',
    config: {
      mode: 'classic',
      is2v2: false,
      goWildDeck: false,
      allowStacking: false,
      allowDiscardAll: false,
      allowSevenZero: false,
      allowChallengeWild4: true,
      drawUntilPlayable: false,
      matchDurationSec: 180,
      turnDurationSec: 15,
      entryCost: 100,
      multiplier: 1,
    },
  },
  {
    id: 'classic_2x',
    label: 'Pro Table',
    sublabel: 'Entry 250 • x2 Multiplier',
    config: {
      mode: 'classic',
      is2v2: false,
      goWildDeck: false,
      allowStacking: false,
      allowDiscardAll: false,
      allowSevenZero: false,
      allowChallengeWild4: true,
      drawUntilPlayable: false,
      matchDurationSec: 180,
      turnDurationSec: 12,
      entryCost: 250,
      multiplier: 2,
    },
  },
  {
    id: 'classic_4x',
    label: 'Grandmaster',
    sublabel: 'Entry 500 • x4 Multiplier',
    config: {
      mode: 'classic',
      is2v2: false,
      goWildDeck: false,
      allowStacking: false,
      allowDiscardAll: false,
      allowSevenZero: false,
      allowChallengeWild4: true,
      drawUntilPlayable: false,
      matchDurationSec: 180,
      turnDurationSec: 10,
      entryCost: 500,
      multiplier: 4,
    },
  },
];

export const GOWILD_TIERS: ModeTierOption[] = [
  {
    id: 'gowild_2x',
    label: 'Wild x2',
    sublabel: 'Discard All • Stack +2/+4',
    config: {
      mode: 'gowild',
      is2v2: false,
      goWildDeck: true,
      allowStacking: true,
      allowDiscardAll: true,
      allowSevenZero: false,
      allowChallengeWild4: false,
      drawUntilPlayable: false,
      matchDurationSec: 180,
      turnDurationSec: 12,
      entryCost: 200,
      multiplier: 2,
    },
  },
  {
    id: 'gowild_4x',
    label: 'Wild x4',
    sublabel: 'Double Action • High Stakes',
    config: {
      mode: 'gowild',
      is2v2: false,
      goWildDeck: true,
      allowStacking: true,
      allowDiscardAll: true,
      allowSevenZero: false,
      allowChallengeWild4: false,
      drawUntilPlayable: false,
      matchDurationSec: 180,
      turnDurationSec: 10,
      entryCost: 500,
      multiplier: 4,
    },
  },
  {
    id: 'gowild_8x',
    label: 'Wild x8',
    sublabel: 'VIP Chaos • 8x Payout',
    config: {
      mode: 'gowild',
      is2v2: false,
      goWildDeck: true,
      allowStacking: true,
      allowDiscardAll: true,
      allowSevenZero: true,
      allowChallengeWild4: false,
      drawUntilPlayable: false,
      matchDurationSec: 180,
      turnDurationSec: 10,
      entryCost: 1000,
      multiplier: 8,
    },
  },
];

export const TEAM2V2_TIERS: ModeTierOption[] = [
  {
    id: 'team_classic',
    label: 'Classic 2v2',
    sublabel: 'See Partner Hand • Shared Win',
    config: {
      mode: 'team2v2',
      is2v2: true,
      goWildDeck: false,
      allowStacking: false,
      allowDiscardAll: false,
      allowSevenZero: false,
      allowChallengeWild4: true,
      drawUntilPlayable: false,
      matchDurationSec: 180,
      turnDurationSec: 14,
      entryCost: 150,
      multiplier: 2,
    },
  },
  {
    id: 'team_gowild',
    label: 'Go Wild 2v2',
    sublabel: 'Partner + Stacking + Discard All',
    config: {
      mode: 'team2v2',
      is2v2: true,
      goWildDeck: true,
      allowStacking: true,
      allowDiscardAll: true,
      allowSevenZero: false,
      allowChallengeWild4: false,
      drawUntilPlayable: false,
      matchDurationSec: 180,
      turnDurationSec: 12,
      entryCost: 400,
      multiplier: 4,
    },
  },
];

export const DEFAULT_CUSTOM_CONFIG: RuleConfig = {
  mode: 'custom',
  is2v2: false,
  goWildDeck: true,
  allowStacking: true,
  allowDiscardAll: true,
  allowSevenZero: true,
  allowChallengeWild4: false,
  drawUntilPlayable: false,
  matchDurationSec: 180,
  turnDurationSec: 15,
  entryCost: 0,
  multiplier: 1,
};

export const BOT_ROSTER = [
  { name: 'Liam', avatar: '🦊' },
  { name: 'Luna', avatar: '🐼' },
  { name: 'Kai', avatar: '🐯' },
  { name: 'Mia', avatar: '🦄' },
  { name: 'Leo', avatar: '🦁' },
  { name: 'Zoe', avatar: '🐰' },
  { name: 'Max', avatar: '🐸' },
  { name: 'Nora', avatar: '🐙' },
];
