export const STARTING_STACK = 1000;
export const SMALL_BLIND = 10;
export const BIG_BLIND = 20;

export type Suit = "s" | "h" | "d" | "c";
export type Rank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;

export interface Card {
  rank: Rank;
  suit: Suit;
}

export type Category =
  | "high"
  | "pair"
  | "two-pair"
  | "three"
  | "straight"
  | "flush"
  | "full-house"
  | "four"
  | "straight-flush"
  | "royal-flush";

export interface EvaluatedHand {
  category: Category;
  /** Tie-break ranks, high to low, padded to 5. */
  kickers: number[];
  /** Comparable score. Higher wins. */
  score: number;
  cards: Card[];
}

export type BotStyle = "conservador" | "agressivo";

export type Street = "preflop" | "flop" | "turn" | "river";

export type Phase = "idle" | "betting" | "reveal" | "showdown" | "session-over";

export interface Seat {
  id: string;
  name: string;
  human: boolean;
  style: BotStyle | null;
  stack: number;
  stackStart: number;
  hole: [Card, Card] | null;
  folded: boolean;
  allIn: boolean;
  betStreet: number;
  committed: number;
  hasActed: boolean;
  /** Incomplete all-in: may call or fold, but not raise. */
  raiseLocked: boolean;
  wentAllIn: boolean;
}

export interface ShownHand {
  seatId: string;
  hole: [Card, Card];
  category: Category;
  label: string;
  score: number;
}

export interface Award {
  seatId: string;
  amount: number;
}

export interface HandResult {
  foldedWin: boolean;
  pot: number;
  awards: Award[];
  shown: ShownHand[];
  summary: string;
}

export interface TableState {
  seats: Seat[];
  button: number;
  sb: number;
  bb: number;
  sbSeat: number | null;
  bbSeat: number | null;
  street: Street;
  board: Card[];
  deck: Card[];
  toAct: number | null;
  currentBet: number;
  minRaise: number;
  phase: Phase;
  revealCount: number;
  handNo: number;
  result: HandResult | null;
  actions: string[];
  startingStack: number;
}

export type Action =
  | { type: "fold" }
  | { type: "check" }
  | { type: "call" }
  | { type: "raise"; to: number }
  | { type: "all-in" };

export interface LegalOptions {
  fold: boolean;
  check: boolean;
  /** Chips the seat must put in to call. 0 when calling is impossible. */
  call: number;
  /** Total street bet of a legal full raise. Null when a full raise is impossible. */
  minRaiseTo: number | null;
  /** Total street bet of an all-in that puts in more than a call. */
  maxRaiseTo: number | null;
  toCall: number;
}

export interface OpponentSpec {
  name: string;
  style: BotStyle;
}
