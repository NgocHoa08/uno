import { CardColor, CardValue, UnoCard } from './types';

export const CARD_COLORS: readonly CardColor[] = ['red', 'blue', 'green', 'yellow'];

const COLOR_SORT_ORDER: Record<UnoCard['color'], number> = {
  red: 0,
  yellow: 1,
  green: 2,
  blue: 3,
  wild: 4,
};

const VALUE_SORT_ORDER: Record<CardValue, number> = {
  '0': 0,
  '1': 1,
  '2': 2,
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
  '7': 7,
  '8': 8,
  '9': 9,
  skip: 10,
  reverse: 11,
  draw2: 12,
  discard_all: 13,
  wild: 14,
  wild4: 15,
};

export function createDeck(goWildDeck: boolean, includeDiscardAll: boolean): UnoCard[] {
  const cards: UnoCard[] = [];
  let seq = 0;

  const pushCard = (color: UnoCard['color'], value: CardValue, count: number) => {
    for (let i = 0; i < count; i++) {
      seq += 1;
      cards.push({ id: `c_${seq}_${color}_${value}`, color, value });
    }
  };

  for (const color of CARD_COLORS) {
    pushCard(color, '0', 1);
    for (const num of ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const) {
      pushCard(color, num, 2);
    }

    const actionCopies = goWildDeck ? 4 : 2;
    pushCard(color, 'skip', actionCopies);
    pushCard(color, 'reverse', actionCopies);
    pushCard(color, 'draw2', actionCopies);

    if (includeDiscardAll) {
      pushCard(color, 'discard_all', goWildDeck ? 2 : 1);
    }
  }

  const wildCopies = goWildDeck ? 6 : 4;
  pushCard('wild', 'wild', wildCopies);
  pushCard('wild', 'wild4', wildCopies);

  return cards;
}

export function shuffleCards<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function getCardPoints(card: UnoCard): number {
  if (card.value === 'wild' || card.value === 'wild4') return 50;
  if (card.value === 'discard_all') return 30;
  if (card.value === 'skip' || card.value === 'reverse' || card.value === 'draw2') return 20;
  return Number(card.value);
}

export function calculateHandPoints(hand: readonly UnoCard[]): number {
  return hand.reduce((total, card) => total + getCardPoints(card), 0);
}

export function sortHand(hand: readonly UnoCard[]): UnoCard[] {
  return [...hand].sort((a, b) => {
    const colorDiff = COLOR_SORT_ORDER[a.color] - COLOR_SORT_ORDER[b.color];
    if (colorDiff !== 0) return colorDiff;
    return VALUE_SORT_ORDER[a.value] - VALUE_SORT_ORDER[b.value];
  });
}

export function isWildCard(card: UnoCard): boolean {
  return card.value === 'wild' || card.value === 'wild4';
}
