import { makeDeck, shuffle } from "./cards";
import { evaluate, handLabel } from "./hand";
import { awardSidePots, buildSidePots } from "./pots";
import type {
  Action,
  Card,
  HandResult,
  LegalOptions,
  OpponentSpec,
  Seat,
  Street,
  TableState,
} from "./types";
import { BIG_BLIND, SMALL_BLIND, STARTING_STACK } from "./types";

export interface CreateTableOptions {
  opponents: OpponentSpec[];
  stack?: number;
  sb?: number;
  bb?: number;
  button?: number;
  heroName?: string;
}

export interface StartHandOptions {
  rng?: () => number;
  /** Exact deck order, top card first. Skips shuffling. */
  deck?: Card[];
}

function emptySeat(partial: Pick<Seat, "id" | "name" | "human" | "style">, stack: number): Seat {
  return {
    ...partial,
    stack,
    stackStart: stack,
    hole: null,
    folded: false,
    allIn: false,
    betStreet: 0,
    committed: 0,
    hasActed: false,
    raiseLocked: false,
    wentAllIn: false,
  };
}

export function createTable(options: CreateTableOptions): TableState {
  if (options.opponents.length < 1 || options.opponents.length > 4) {
    throw new Error("A mesa precisa de 1 a 4 bots");
  }
  const stack = options.stack ?? STARTING_STACK;
  const bb = options.bb ?? BIG_BLIND;
  const seats = [
    emptySeat({ id: "hero", name: options.heroName ?? "Você", human: true, style: null }, stack),
    ...options.opponents.map((opponent, index) =>
      emptySeat(
        {
          id: `bot-${index + 1}`,
          name: opponent.name,
          human: false,
          style: opponent.style,
        },
        stack,
      ),
    ),
  ];
  return {
    seats,
    button: options.button ?? 0,
    sb: options.sb ?? SMALL_BLIND,
    bb,
    sbSeat: null,
    bbSeat: null,
    street: "preflop",
    board: [],
    deck: [],
    toAct: null,
    currentBet: 0,
    minRaise: bb,
    phase: "idle",
    revealCount: 0,
    handNo: 0,
    result: null,
    actions: [],
    startingStack: stack,
  };
}

export function potTotal(state: TableState): number {
  return state.seats.reduce((sum, seat) => sum + seat.committed, 0);
}

export function potCenter(state: TableState): number {
  const street = state.seats.reduce((sum, seat) => sum + seat.betStreet, 0);
  return potTotal(state) - street;
}

export function stackSum(state: TableState): number {
  return state.seats.reduce((sum, seat) => sum + seat.stack, 0);
}

function pushLog(state: TableState, line: string) {
  state.actions = [...state.actions, line].slice(-8);
}

function nextMatching(state: TableState, from: number, pred: (index: number) => boolean): number | null {
  const n = state.seats.length;
  for (let step = 1; step <= n; step++) {
    const index = (from + step) % n;
    if (pred(index)) return index;
  }
  return null;
}

function needsToAct(state: TableState, seat: Seat): boolean {
  if (seat.folded || seat.allIn || seat.stack <= 0 || !seat.hole) return false;
  if (seat.betStreet < state.currentBet) return true;
  if (!seat.hasActed) return true;
  return false;
}

function firstFrom(state: TableState, start: number): number | null {
  const n = state.seats.length;
  for (let step = 0; step < n; step++) {
    const index = (start + step) % n;
    if (needsToAct(state, state.seats[index]!)) return index;
  }
  return null;
}

function contenders(state: TableState): Seat[] {
  return state.seats.filter((seat) => !seat.folded && seat.hole);
}

function canBet(state: TableState): Seat[] {
  return contenders(state).filter((seat) => !seat.allIn && seat.stack > 0);
}

function oddChipOrder(state: TableState): string[] {
  const ids: string[] = [];
  const n = state.seats.length;
  for (let step = 1; step <= n; step++) ids.push(state.seats[(state.button + step) % n]!.id);
  return ids;
}

function finish(state: TableState, result: HandResult) {
  for (const seat of state.seats) seat.betStreet = 0;
  state.result = result;
  state.phase = "showdown";
  state.toAct = null;
  state.revealCount = 0;
}

function awardUncontested(state: TableState) {
  const winner = contenders(state)[0];
  if (!winner) {
    state.phase = "session-over";
    state.toAct = null;
    return;
  }
  const pot = potTotal(state);
  winner.stack += pot;
  const summary = `${winner.name} leva ${pot} fichas. Todo mundo desistiu.`;
  finish(state, { foldedWin: true, pot, awards: [{ seatId: winner.id, amount: pot }], shown: [], summary });
}

function resolveShowdown(state: TableState) {
  const live = contenders(state);
  const scores: Record<string, number> = {};
  const shown = live.map((seat) => {
    const hand = evaluate([...seat.hole!, ...state.board]);
    scores[seat.id] = hand.score;
    return {
      seatId: seat.id,
      hole: seat.hole!,
      category: hand.category,
      label: handLabel(hand),
      score: hand.score,
    };
  });

  const pots = buildSidePots(
    state.seats
      .filter((seat) => seat.committed > 0)
      .map((seat) => ({ id: seat.id, amount: seat.committed, folded: seat.folded })),
  );
  const gains = awardSidePots(pots, scores, oddChipOrder(state));
  const awards = Object.entries(gains)
    .filter(([, amount]) => amount > 0)
    .map(([seatId, amount]) => ({ seatId, amount }));

  for (const award of awards) {
    const seat = state.seats.find((item) => item.id === award.seatId);
    if (seat) seat.stack += award.amount;
  }

  const best = Math.max(...shown.map((hand) => hand.score));
  const winners = shown.filter((hand) => hand.score === best);
  const names = winners.map((hand) => state.seats.find((seat) => seat.id === hand.seatId)?.name ?? hand.seatId);
  const label = winners.length === 1 ? winners[0]!.label : winners.map((hand) => hand.label).join(" / ");
  const pot = potTotal(state);
  const summary =
    winners.length === 1
      ? `${names[0]} ganha o pote de ${pot} com ${label.toLowerCase()}.`
      : `Pote de ${pot} dividido: ${names.join(" e ")} (${label.toLowerCase()}).`;

  finish(state, { foldedWin: false, pot, awards, shown, summary });
}

function closeBetting(state: TableState) {
  state.toAct = null;
  if (contenders(state).length <= 1) {
    awardUncontested(state);
    return;
  }
  if (state.board.length >= 5) {
    resolveShowdown(state);
    return;
  }
  state.phase = "reveal";
  state.revealCount = state.board.length === 0 ? 3 : 1;
}

function openStreet(state: TableState) {
  const street: Street =
    state.board.length >= 5 ? "river" : state.board.length === 4 ? "turn" : "flop";
  state.street = street;
  state.currentBet = 0;
  state.minRaise = state.bb;
  for (const seat of state.seats) {
    seat.betStreet = 0;
    seat.hasActed = false;
    seat.raiseLocked = false;
  }
  const actor = firstFrom(state, (state.button + 1) % state.seats.length);
  if (actor == null) {
    closeBetting(state);
    return;
  }
  state.phase = "betting";
  state.toAct = actor;
}

function postBlind(state: TableState, index: number, amount: number, label: string) {
  const seat = state.seats[index]!;
  const pay = Math.min(seat.stack, amount);
  seat.stack -= pay;
  seat.betStreet += pay;
  seat.committed += pay;
  if (seat.stack === 0) {
    seat.allIn = true;
    seat.wentAllIn = true;
  }
  pushLog(state, `${seat.name} posta o ${label} de ${pay}.`);
}

export function startHand(state: TableState, options: StartHandOptions = {}): TableState {
  const next = structuredClone(state);
  if (next.handNo > 0) {
    const moved = nextMatching(next, next.button, (index) => next.seats[index]!.stack > 0);
    if (moved == null) {
      next.phase = "session-over";
      next.toAct = null;
      return next;
    }
    next.button = moved;
  }

  const alive = next.seats.filter((seat) => seat.stack > 0);
  if (alive.length < 2) {
    next.phase = "session-over";
    next.toAct = null;
    return next;
  }

  next.handNo += 1;
  next.board = [];
  next.street = "preflop";
  next.currentBet = 0;
  next.minRaise = next.bb;
  next.result = null;
  next.actions = [];
  next.revealCount = 0;
  next.phase = "betting";
  next.deck = options.deck ? options.deck.slice() : shuffle(makeDeck(), options.rng ?? Math.random);

  for (const seat of next.seats) {
    seat.stackStart = seat.stack;
    seat.hole = null;
    seat.folded = seat.stack <= 0;
    seat.allIn = false;
    seat.betStreet = 0;
    seat.committed = 0;
    seat.hasActed = false;
    seat.raiseLocked = false;
    seat.wentAllIn = false;
  }

  const order: number[] = [];
  let cursor = next.button;
  const aliveCount = next.seats.filter((seat) => seat.stack > 0).length;
  for (let i = 0; i < aliveCount; i++) {
    cursor = nextMatching(next, cursor, (index) => next.seats[index]!.stack > 0)!;
    order.push(cursor);
  }
  const dealt = new Map<number, Card[]>();
  for (let round = 0; round < 2; round++) {
    for (const index of order) {
      const card = next.deck.shift();
      if (!card) throw new Error("Baralho acabou na distribuição");
      const cards = dealt.get(index) ?? [];
      cards.push(card);
      dealt.set(index, cards);
    }
  }
  for (const [index, cards] of dealt) {
    next.seats[index]!.hole = [cards[0]!, cards[1]!];
  }

  const headsUp = order.length === 2;
  const sbSeat = headsUp ? next.button : order[0]!;
  const bbSeat = headsUp ? order[0]! : order[1]!;
  next.sbSeat = sbSeat;
  next.bbSeat = bbSeat;
  postBlind(next, sbSeat, next.sb, "small blind");
  postBlind(next, bbSeat, next.bb, "big blind");
  next.currentBet = Math.max(...next.seats.map((seat) => seat.betStreet));

  const first = headsUp ? next.button : (bbSeat + 1) % next.seats.length;
  const actor = firstFrom(next, first);
  if (actor == null) closeBetting(next);
  else next.toAct = actor;
  return next;
}

export function legalOptions(state: TableState, index: number | null = state.toAct): LegalOptions {
  const empty: LegalOptions = {
    fold: false,
    check: false,
    call: 0,
    minRaiseTo: null,
    maxRaiseTo: null,
    toCall: 0,
  };
  if (state.phase !== "betting" || index == null) return empty;
  const seat = state.seats[index];
  if (!seat || seat.folded || seat.allIn || !seat.hole) return empty;

  const toCall = Math.max(0, state.currentBet - seat.betStreet);
  const check = toCall === 0;
  const fold = toCall > 0;
  const call = toCall > 0 && seat.stack > 0 ? Math.min(toCall, seat.stack) : 0;

  let minRaiseTo: number | null = null;
  let maxRaiseTo: number | null = null;
  if (!seat.raiseLocked && seat.stack > toCall) {
    const maxTarget = seat.betStreet + seat.stack;
    const minFull = state.currentBet === 0 ? state.minRaise : state.currentBet + state.minRaise;
    if (maxTarget > state.currentBet) {
      maxRaiseTo = maxTarget;
      if (maxTarget >= minFull) minRaiseTo = minFull;
    }
  }

  return { fold, check, call, minRaiseTo, maxRaiseTo, toCall };
}

function putChips(state: TableState, index: number, targetTotal: number, kind: "call" | "raise") {
  const seat = state.seats[index]!;
  const pay = targetTotal - seat.betStreet;
  if (pay < 0) throw new Error("Valor de aposta inválido");
  if (pay > seat.stack) throw new Error("Fichas insuficientes");
  seat.stack -= pay;
  seat.betStreet = targetTotal;
  seat.committed += pay;
  if (seat.stack === 0) {
    seat.allIn = true;
    seat.wentAllIn = true;
  }
  seat.hasActed = true;

  if (kind === "raise" && targetTotal > state.currentBet) {
    const raiseSize = targetTotal - state.currentBet;
    const full = raiseSize >= state.minRaise;
    if (full) {
      state.minRaise = raiseSize;
      state.currentBet = targetTotal;
      for (const other of state.seats) {
        if (other.id === seat.id || other.folded || other.allIn) continue;
        other.hasActed = false;
        other.raiseLocked = false;
      }
    } else {
      state.currentBet = targetTotal;
      for (const other of state.seats) {
        if (other.folded || other.allIn) continue;
        if (other.hasActed) other.raiseLocked = true;
      }
    }
  }
}

function advance(state: TableState) {
  if (contenders(state).length <= 1) {
    closeBetting(state);
    return;
  }
  const start = state.toAct ?? 0;
  const n = state.seats.length;
  for (let step = 1; step <= n; step++) {
    const index = (start + step) % n;
    if (needsToAct(state, state.seats[index]!)) {
      state.toAct = index;
      return;
    }
  }
  closeBetting(state);
}

export function applyAction(state: TableState, action: Action): TableState {
  if (state.phase !== "betting" || state.toAct == null) {
    throw new Error("Não é hora de agir");
  }
  const next = structuredClone(state);
  const index = next.toAct!;
  const seat = next.seats[index]!;
  const options = legalOptions(next, index);

  if (action.type === "fold") {
    if (!options.fold) throw new Error("Não pode desistir");
    seat.folded = true;
    seat.hasActed = true;
    pushLog(next, `${seat.name} desiste.`);
  } else if (action.type === "check") {
    if (!options.check) throw new Error("Não pode passar");
    seat.hasActed = true;
    pushLog(next, `${seat.name} passa.`);
  } else if (action.type === "call") {
    if (options.call <= 0) throw new Error("Não pode pagar");
    const target = seat.betStreet + options.call;
    const allIn = options.call >= seat.stack;
    putChips(next, index, target, "call");
    pushLog(next, allIn ? `${seat.name} vai de all-in.` : `${seat.name} paga ${options.call}.`);
  } else if (action.type === "raise") {
    if (
      options.minRaiseTo == null ||
      options.maxRaiseTo == null ||
      action.to < options.minRaiseTo ||
      action.to > options.maxRaiseTo
    ) {
      throw new Error("Aumento inválido");
    }
    const opening = next.currentBet === 0;
    const allIn = action.to === seat.betStreet + seat.stack;
    putChips(next, index, action.to, "raise");
    pushLog(
      next,
      allIn
        ? `${seat.name} vai de all-in.`
        : opening
          ? `${seat.name} aposta ${action.to}.`
          : `${seat.name} aumenta para ${action.to}.`,
    );
  } else if (action.type === "all-in") {
    if (seat.stack <= 0) throw new Error("Sem fichas");
    const target = seat.betStreet + seat.stack;
    if (target <= next.currentBet) {
      if (options.call <= 0 && target === seat.betStreet) throw new Error("All-in inválido");
      putChips(next, index, target, "call");
    } else {
      if (seat.raiseLocked) throw new Error("Não pode aumentar");
      putChips(next, index, target, "raise");
    }
    pushLog(next, `${seat.name} vai de all-in.`);
  }

  advance(next);
  return next;
}

export function revealNext(state: TableState): TableState {
  if (state.phase !== "reveal") throw new Error("Nada para revelar");
  const next = structuredClone(state);
  const count = next.revealCount;
  if (count <= 0) throw new Error("Revelação vazia");
  for (let i = 0; i < count; i++) {
    const card = next.deck.shift();
    if (!card) throw new Error("Baralho acabou");
    next.board.push(card);
  }
  next.revealCount = 0;
  if (next.board.length >= 5) next.street = "river";
  else if (next.board.length === 4) next.street = "turn";
  else next.street = "flop";

  if (canBet(next).length >= 2) {
    openStreet(next);
    return next;
  }
  if (next.board.length >= 5) {
    resolveShowdown(next);
    return next;
  }
  next.phase = "reveal";
  next.revealCount = 1;
  next.toAct = null;
  return next;
}

export function seatBadges(state: TableState, index: number): string {
  const marks: string[] = [];
  if (index === state.button) marks.push("D");
  if (index === state.sbSeat) marks.push("PB");
  if (index === state.bbSeat) marks.push("GB");
  return marks.join(" · ");
}

export function streetLabel(street: Street): string {
  if (street === "preflop") return "Pré-flop";
  if (street === "flop") return "Flop";
  if (street === "turn") return "Turn";
  return "River";
}
