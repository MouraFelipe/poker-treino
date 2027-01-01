import { legalOptions, potTotal } from "./engine";
import { evaluate } from "./hand";
import type { Action, Card, TableState } from "./types";

const RANK_POINTS: Record<number, number> = {
  14: 10,
  13: 8,
  12: 7,
  11: 6,
  10: 5,
  9: 4.5,
  8: 4,
  7: 3.5,
  6: 3,
  5: 2.5,
  4: 2,
  3: 1.5,
  2: 1,
};

/** Chen-style preflop score. Higher is stronger. */
export function chenScore(a: Card, b: Card): number {
  const high = a.rank >= b.rank ? a : b;
  const low = high === a ? b : a;
  let score = RANK_POINTS[high.rank] ?? 1;
  if (a.rank === b.rank) score = Math.max(score * 2, 5);
  if (a.suit === b.suit) score += 2;
  const gap = high.rank - low.rank - 1;
  if (gap === 1) score -= 1;
  else if (gap === 2) score -= 2;
  else if (gap === 3) score -= 4;
  else if (gap >= 4) score -= 5;
  if (gap <= 1 && high.rank < 12 && a.rank !== b.rank) score += 1;
  return score;
}

const CATEGORY_STRENGTH: Record<string, number> = {
  high: 0.12,
  pair: 0.42,
  "two-pair": 0.64,
  three: 0.76,
  straight: 0.84,
  flush: 0.88,
  "full-house": 0.94,
  four: 0.98,
  "straight-flush": 0.99,
  "royal-flush": 1,
};

function hasFlushDraw(cards: Card[]): boolean {
  const counts = new Map<string, number>();
  for (const card of cards) counts.set(card.suit, (counts.get(card.suit) ?? 0) + 1);
  let fours = false;
  let fives = false;
  for (const count of counts.values()) {
    if (count === 4) fours = true;
    if (count >= 5) fives = true;
  }
  return fours && !fives;
}

function hasOpenEnded(cards: Card[]): boolean {
  const set = new Set<number>(cards.map((card) => card.rank));
  if (set.has(14)) set.add(1);
  const values = [...set].sort((a, b) => a - b);
  let run = 1;
  for (let i = 1; i < values.length; i++) {
    if (values[i] === values[i - 1]! + 1) {
      run += 1;
      if (run === 4) return true;
    } else if (values[i] !== values[i - 1]) run = 1;
  }
  return false;
}

function postflopStrength(hole: [Card, Card], board: Card[]): number {
  const cards = [...hole, ...board];
  const hand = evaluate(cards);
  let strength = CATEGORY_STRENGTH[hand.category] ?? 0.1;
  if (board.length < 5 && strength < 0.7 && (hasFlushDraw(cards) || hasOpenEnded(cards))) {
    strength += 0.16;
  }
  return strength;
}

function preflopRaise(state: TableState, index: number): Action | null {
  const options = legalOptions(state, index);
  const seat = state.seats[index]!;
  if (options.maxRaiseTo == null) return null;
  const min = options.minRaiseTo ?? options.maxRaiseTo;
  const target = Math.min(options.maxRaiseTo, Math.max(min, state.currentBet * 3));
  if (target >= seat.betStreet + seat.stack || options.minRaiseTo == null) return { type: "all-in" };
  return { type: "raise", to: target };
}

function sizedRaise(state: TableState, index: number, fraction: number): Action | null {
  const options = legalOptions(state, index);
  const seat = state.seats[index]!;
  if (options.maxRaiseTo == null) return null;
  const pot = potTotal(state);
  const desired =
    state.currentBet === 0
      ? Math.max(state.bb, Math.round(pot * fraction) || state.bb)
      : state.currentBet + Math.max(state.minRaise, Math.round((pot + options.toCall) * fraction));
  const min = options.minRaiseTo ?? options.maxRaiseTo;
  const target = Math.min(options.maxRaiseTo, Math.max(min, desired));
  if (target >= seat.betStreet + seat.stack || options.minRaiseTo == null) return { type: "all-in" };
  return { type: "raise", to: target };
}

function fallback(state: TableState, index: number): Action {
  const options = legalOptions(state, index);
  if (options.check) return { type: "check" };
  if (options.call > 0) return { type: "call" };
  if (options.fold) return { type: "fold" };
  return { type: "check" };
}

/** Rule-based decision with a little randomness. `rng` returns 0..1. */
export function decideBot(state: TableState, rng: () => number = Math.random): Action {
  if (state.phase !== "betting" || state.toAct == null) return { type: "check" };
  const index = state.toAct;
  const seat = state.seats[index];
  if (!seat?.hole) return fallback(state, index);

  const options = legalOptions(state, index);
  const noise = rng();
  const aggressive = seat.style === "agressivo";
  const bluffRate = aggressive ? 0.28 : 0.05;

  if (state.board.length === 0) {
    const score = chenScore(seat.hole[0], seat.hole[1]);
    const callAt = aggressive ? 4 : 7.5;
    const raiseAt = aggressive ? 7 : 11;
    const bluff = noise < bluffRate;
    if (options.check) {
      if (score >= raiseAt || bluff) return preflopRaise(state, index) ?? { type: "check" };
      return { type: "check" };
    }
    if (score < callAt && !bluff) return options.fold ? { type: "fold" } : fallback(state, index);
    if ((score >= raiseAt || (bluff && aggressive)) && options.minRaiseTo != null && noise > 0.35) {
      return preflopRaise(state, index) ?? { type: "call" };
    }
    if (options.call > 0) return { type: "call" };
    return fallback(state, index);
  }

  const strength = postflopStrength(seat.hole, state.board);
  const pot = potTotal(state);
  const pressure = options.toCall <= 0 ? 0 : options.toCall / (pot + options.toCall);

  if (options.toCall === 0) {
    const wantBet = strength >= (aggressive ? 0.48 : 0.64) || (aggressive && noise < 0.22);
    if (wantBet) return sizedRaise(state, index, aggressive ? 0.8 : 0.66) ?? { type: "check" };
    return { type: "check" };
  }

  if (strength >= (aggressive ? 0.62 : 0.74) && options.minRaiseTo != null && noise > 0.4) {
    return sizedRaise(state, index, 1) ?? { type: "call" };
  }
  const cushion = aggressive ? 0.06 : 0;
  if (strength + cushion >= pressure && strength >= (aggressive ? 0.26 : 0.36)) {
    return { type: "call" };
  }
  if (aggressive && noise < 0.16 && options.minRaiseTo != null) {
    return sizedRaise(state, index, 0.7) ?? { type: "call" };
  }
  if (options.fold) return { type: "fold" };
  return fallback(state, index);
}
