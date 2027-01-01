import { rankPlural, rankSingular } from "./cards";
import type { Card, Category, EvaluatedHand } from "./types";

const CATEGORY_RANK: Record<Category, number> = {
  high: 0,
  pair: 1,
  "two-pair": 2,
  three: 3,
  straight: 4,
  flush: 5,
  "full-house": 6,
  four: 7,
  "straight-flush": 8,
  "royal-flush": 9,
};

function pack(category: Category, kickers: number[]): number {
  let score = CATEGORY_RANK[category];
  for (let i = 0; i < 5; i++) score = score * 15 + (kickers[i] ?? 0);
  return score;
}

function combinationsOfFive(cards: Card[]): Card[][] {
  const out: Card[][] = [];
  const n = cards.length;
  for (let a = 0; a < n; a++) {
    for (let b = a + 1; b < n; b++) {
      for (let c = b + 1; c < n; c++) {
        for (let d = c + 1; d < n; d++) {
          for (let e = d + 1; e < n; e++) {
            out.push([cards[a]!, cards[b]!, cards[c]!, cards[d]!, cards[e]!]);
          }
        }
      }
    }
  }
  return out;
}

function scoreFive(cards: Card[]): EvaluatedHand {
  if (cards.length !== 5) throw new Error("Uma mão avaliada tem 5 cartas");
  const ranks = cards.map((card) => card.rank).sort((a, b) => b - a);
  const flush = cards.every((card) => card.suit === cards[0]!.suit);

  const counts = new Map<number, number>();
  for (const rank of ranks) counts.set(rank, (counts.get(rank) ?? 0) + 1);
  const groups = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);

  const unique = [...new Set(ranks)];
  let straightHigh = 0;
  if (unique.length === 5) {
    const wheel =
      unique[0] === 14 && unique[1] === 5 && unique[2] === 4 && unique[3] === 3 && unique[4] === 2;
    if (wheel) straightHigh = 5;
    else if (unique[0]! - unique[4]! === 4) straightHigh = unique[0]!;
  }

  let category: Category;
  let kickers: number[];

  if (straightHigh && flush) {
    category = straightHigh === 14 ? "royal-flush" : "straight-flush";
    kickers = [straightHigh];
  } else if (groups[0]![1] === 4) {
    category = "four";
    kickers = [groups[0]![0], groups[1]![0]];
  } else if (groups[0]![1] === 3 && groups[1]?.[1] === 2) {
    category = "full-house";
    kickers = [groups[0]![0], groups[1]![0]];
  } else if (flush) {
    category = "flush";
    kickers = ranks;
  } else if (straightHigh) {
    category = "straight";
    kickers = [straightHigh];
  } else if (groups[0]![1] === 3) {
    category = "three";
    kickers = [groups[0]![0], ...groups.slice(1).map((group) => group[0])];
  } else if (groups[0]![1] === 2 && groups[1]?.[1] === 2) {
    category = "two-pair";
    const high = Math.max(groups[0]![0], groups[1]![0]);
    const low = Math.min(groups[0]![0], groups[1]![0]);
    kickers = [high, low, groups[2]![0]];
  } else if (groups[0]![1] === 2) {
    category = "pair";
    kickers = [groups[0]![0], ...groups.slice(1).map((group) => group[0])];
  } else {
    category = "high";
    kickers = ranks;
  }

  while (kickers.length < 5) kickers.push(0);

  return {
    category,
    kickers,
    score: pack(category, kickers),
    cards,
  };
}

/** Best 5-card hand inside 5, 6 or 7 cards. */
export function evaluate(cards: Card[]): EvaluatedHand {
  if (cards.length < 5 || cards.length > 7) {
    throw new Error("Avalie de 5 a 7 cartas");
  }
  if (cards.length === 5) return scoreFive(cards);
  let best: EvaluatedHand | null = null;
  for (const combo of combinationsOfFive(cards)) {
    const scored = scoreFive(combo);
    if (!best || scored.score > best.score) best = scored;
  }
  return best!;
}

export function compareHands(a: EvaluatedHand, b: EvaluatedHand): number {
  return a.score - b.score;
}

export function handLabel(hand: EvaluatedHand): string {
  const k = hand.kickers;
  switch (hand.category) {
    case "royal-flush":
      return "Royal flush";
    case "straight-flush":
      return `Straight flush, ${rankSingular(k[0]!).toLowerCase()} alto`;
    case "four":
      return `Quadra de ${rankPlural(k[0]!)}`;
    case "full-house":
      return `Full house, ${rankPlural(k[0]!)} cheio de ${rankPlural(k[1]!)}`;
    case "flush":
      return `Flush, ${rankSingular(k[0]!).toLowerCase()} alto`;
    case "straight":
      return k[0] === 5 ? "Sequência até o cinco" : `Sequência, ${rankSingular(k[0]!).toLowerCase()} alto`;
    case "three":
      return `Trinca de ${rankPlural(k[0]!)}`;
    case "two-pair":
      return `Dois pares, ${rankPlural(k[0]!)} e ${rankPlural(k[1]!)}`;
    case "pair":
      return `Par de ${rankPlural(k[0]!)}`;
    case "high":
      return `Carta alta, ${rankSingular(k[0]!).toLowerCase()}`;
  }
}
