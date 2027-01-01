export interface Contribution {
  id: string;
  /** Total chips committed this hand. */
  amount: number;
  folded: boolean;
}

export interface SidePot {
  amount: number;
  /** Players who can win this pot, in no particular order. */
  eligible: string[];
}

/**
 * Split committed chips into side pots.
 * Folded players contribute chips but cannot win.
 * An uncalled raise becomes a pot only the bettor can win (the return).
 */
export function buildSidePots(players: readonly Contribution[]): SidePot[] {
  const involved = players.filter((player) => player.amount > 0);
  if (involved.length === 0) return [];

  const levels = [...new Set(involved.map((player) => player.amount))].sort((a, b) => a - b);
  const pots: SidePot[] = [];
  let previous = 0;

  for (const level of levels) {
    const inLevel = involved.filter((player) => player.amount >= level);
    const slice = (level - previous) * inLevel.length;
    const eligible = inLevel.filter((player) => !player.folded).map((player) => player.id);
    if (slice > 0) {
      if (eligible.length === 0 && pots.length > 0) pots[pots.length - 1]!.amount += slice;
      else pots.push({ amount: slice, eligible });
    }
    previous = level;
  }

  const merged: SidePot[] = [];
  for (const pot of pots) {
    const key = [...pot.eligible].sort().join("|");
    const last = merged[merged.length - 1];
    const lastKey = last ? [...last.eligible].sort().join("|") : null;
    if (last && lastKey === key) last.amount += pot.amount;
    else merged.push({ amount: pot.amount, eligible: pot.eligible.slice() });
  }
  return merged;
}

function scoreOf(scores: Readonly<Record<string, number>>, id: string): number | undefined {
  return Object.prototype.hasOwnProperty.call(scores, id) ? scores[id] : undefined;
}

/**
 * Pay each pot to the best eligible hand.
 * Odd chips go to the earliest winner in `oddChipOrder`
 * (clockwise, starting from the seat left of the button).
 */
export function awardSidePots(
  pots: readonly SidePot[],
  scores: Readonly<Record<string, number>>,
  oddChipOrder: readonly string[],
): Record<string, number> {
  const gains: Record<string, number> = {};
  const add = (id: string, amount: number) => {
    gains[id] = (gains[id] ?? 0) + amount;
  };

  for (const pot of pots) {
    const eligible = pot.eligible.filter((id) => scoreOf(scores, id) !== undefined);
    if (eligible.length === 0 || pot.amount <= 0) continue;

    let best = -Infinity;
    for (const id of eligible) best = Math.max(best, scoreOf(scores, id)!);
    const winners = new Set(eligible.filter((id) => scoreOf(scores, id) === best));

    const ordered = oddChipOrder.filter((id) => winners.has(id));
    for (const id of winners) if (!ordered.includes(id)) ordered.push(id);

    const share = Math.floor(pot.amount / ordered.length);
    let remainder = pot.amount % ordered.length;
    for (const id of ordered) {
      const extra = remainder > 0 ? 1 : 0;
      if (remainder > 0) remainder -= 1;
      add(id, share + extra);
    }
  }

  return gains;
}
