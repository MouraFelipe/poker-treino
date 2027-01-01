import { makeDeck } from "./cards";
import { evaluate } from "./hand";
import type { Card } from "./types";

export interface EquityResult {
  /** Win equity plus a split of ties, from 0 to 100. */
  equity: number;
  /** Strict wins, from 0 to 100. */
  win: number;
  /** Hands that tied for the best, from 0 to 100. */
  tie: number;
  iterations: number;
}

function key(card: Card): string {
  return `${card.rank}${card.suit}`;
}

/**
 * Monte Carlo equity of a known hole + board against `opponents` random hands.
 * This is not a read on the bots at the table.
 */
export function estimateEquity(
  hole: readonly [Card, Card],
  board: readonly Card[],
  opponents: number,
  iterations: number,
  rng: () => number = Math.random,
): EquityResult {
  if (opponents < 1 || iterations < 1) {
    return { equity: 0, win: 0, tie: 0, iterations: 0 };
  }
  const dead = new Set([key(hole[0]), key(hole[1]), ...board.map(key)]);
  const remaining = makeDeck().filter((card) => !dead.has(key(card)));
  const need = opponents * 2 + Math.max(0, 5 - board.length);
  if (remaining.length < need) return { equity: 0, win: 0, tie: 0, iterations: 0 };

  let equitySum = 0;
  let wins = 0;
  let ties = 0;

  for (let sim = 0; sim < iterations; sim++) {
    for (let i = 0; i < need; i++) {
      const j = i + Math.floor(rng() * (remaining.length - i));
      const swap = remaining[i]!;
      remaining[i] = remaining[j]!;
      remaining[j] = swap;
    }
    let cursor = 0;
    const fullBoard = board.slice();
    const boardNeed = 5 - board.length;
    for (let i = 0; i < boardNeed; i++) fullBoard.push(remaining[cursor++]!);

    const hero = evaluate([hole[0], hole[1], ...fullBoard]);
    let best = hero.score;
    let sharers = 1;
    let heroBest = true;
    for (let opponent = 0; opponent < opponents; opponent++) {
      const a = remaining[cursor++]!;
      const b = remaining[cursor++]!;
      const score = evaluate([a, b, ...fullBoard]).score;
      if (score > best) {
        best = score;
        heroBest = false;
        sharers = 1;
      } else if (score === best) {
        sharers += 1;
      }
    }
    if (!heroBest) continue;
    if (sharers === 1) {
      wins += 1;
      equitySum += 1;
    } else {
      ties += 1;
      equitySum += 1 / sharers;
    }
  }

  const scale = 100 / iterations;
  return {
    equity: equitySum * scale,
    win: wins * scale,
    tie: ties * scale,
    iterations,
  };
}
