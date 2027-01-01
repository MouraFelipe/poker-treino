export interface Stats {
  version: 1;
  hands: number;
  wins: number;
  losses: number;
  folds: number;
  showdowns: number;
  allIns: number;
  chipsNet: number;
  biggestPot: number;
  tables: number;
  bestStack: number;
  updatedAt: string;
}

export const STATS_KEY = "feltro-stats-v1";

export function emptyStats(): Stats {
  return {
    version: 1,
    hands: 0,
    wins: 0,
    losses: 0,
    folds: 0,
    showdowns: 0,
    allIns: 0,
    chipsNet: 0,
    biggestPot: 0,
    tables: 0,
    bestStack: 0,
    updatedAt: new Date(0).toISOString(),
  };
}

export function loadStats(): Stats {
  if (typeof localStorage === "undefined") return emptyStats();
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return emptyStats();
    return parseBackup(raw) ?? emptyStats();
  } catch {
    return emptyStats();
  }
}

export function saveStats(stats: Stats) {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(STATS_KEY, serializeStats(stats));
}

export interface HandRecord {
  heroWon: boolean;
  heroLost: boolean;
  heroFolded: boolean;
  heroAllIn: boolean;
  showdown: boolean;
  net: number;
  pot: number;
  heroStack: number;
}

export function recordHand(stats: Stats, hand: HandRecord): Stats {
  return {
    ...stats,
    hands: stats.hands + 1,
    wins: stats.wins + (hand.heroWon ? 1 : 0),
    losses: stats.losses + (hand.heroLost ? 1 : 0),
    folds: stats.folds + (hand.heroFolded ? 1 : 0),
    showdowns: stats.showdowns + (hand.showdown ? 1 : 0),
    allIns: stats.allIns + (hand.heroAllIn ? 1 : 0),
    chipsNet: stats.chipsNet + hand.net,
    biggestPot: Math.max(stats.biggestPot, hand.pot),
    bestStack: Math.max(stats.bestStack, hand.heroStack),
    updatedAt: new Date().toISOString(),
  };
}

export function recordTable(stats: Stats): Stats {
  return { ...stats, tables: stats.tables + 1, updatedAt: new Date().toISOString() };
}

export function serializeStats(stats: Stats): string {
  return JSON.stringify(stats, null, 2);
}

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function parseBackup(text: string): Stats | null {
  try {
    const data = JSON.parse(text) as Partial<Stats>;
    if (data.version !== 1) return null;
    if (
      !isNumber(data.hands) ||
      !isNumber(data.wins) ||
      !isNumber(data.losses) ||
      !isNumber(data.folds) ||
      !isNumber(data.showdowns) ||
      !isNumber(data.allIns) ||
      !isNumber(data.chipsNet) ||
      !isNumber(data.biggestPot) ||
      !isNumber(data.tables) ||
      !isNumber(data.bestStack)
    ) {
      return null;
    }
    return {
      version: 1,
      hands: data.hands,
      wins: data.wins,
      losses: data.losses,
      folds: data.folds,
      showdowns: data.showdowns,
      allIns: data.allIns,
      chipsNet: data.chipsNet,
      biggestPot: data.biggestPot,
      tables: data.tables,
      bestStack: data.bestStack,
      updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : new Date(0).toISOString(),
    };
  } catch {
    return null;
  }
}
