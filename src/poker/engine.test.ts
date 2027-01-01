import { describe, expect, it } from "vitest";
import { parseCards } from "./cards";
import { decideBot } from "./bots";
import {
  applyAction,
  createTable,
  legalOptions,
  potTotal,
  revealNext,
  stackSum,
  startHand,
} from "./engine";
import type { Action, Card, TableState } from "./types";

function headsUp() {
  return createTable({
    opponents: [{ name: "Vera", style: "conservador" }],
  });
}

function three() {
  return createTable({
    opponents: [
      { name: "Vera", style: "conservador" },
      { name: "Caio", style: "agressivo" },
    ],
    button: 2,
  });
}

function mulberry32(seed: number) {
  let a = seed;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function choose(state: TableState, rng: () => number): Action {
  const options = legalOptions(state);
  const roll = rng();
  if (options.check && roll < 0.72) return { type: "check" };
  if (options.call > 0 && roll < 0.9) return { type: "call" };
  if (options.minRaiseTo != null && roll < 0.97) return { type: "raise", to: options.minRaiseTo };
  if (options.fold && roll < 0.99) return { type: "fold" };
  if (options.maxRaiseTo != null) return { type: "all-in" };
  if (options.check) return { type: "check" };
  if (options.call > 0) return { type: "call" };
  if (options.fold) return { type: "fold" };
  throw new Error("sem ação legal");
}

describe("apostas", () => {
  it("posta blinds heads-up e o botão age primeiro no pré-flop", () => {
    const state = startHand(headsUp(), { deck: parseCards("2c Ah 3d Kh 9s 8d 7c 6h 5s") });
    expect(state.button).toBe(0);
    expect(state.sbSeat).toBe(0);
    expect(state.bbSeat).toBe(1);
    expect(state.seats[0]!.betStreet).toBe(10);
    expect(state.seats[1]!.betStreet).toBe(20);
    expect(state.seats[0]!.stack).toBe(990);
    expect(state.toAct).toBe(0);
    expect(state.seats[0]!.hole).toEqual(parseCards("Ah Kh"));
    expect(state.seats[1]!.hole).toEqual(parseCards("2c 3d"));
    expect(potTotal(state)).toBe(30);
  });

  it("em três jogadores o botão não age primeiro no pré-flop", () => {
    const state = startHand(three(), { rng: () => 0.3 });
    expect(state.sbSeat).toBe(0);
    expect(state.bbSeat).toBe(1);
    expect(state.toAct).toBe(2);
    expect(state.seats[0]!.betStreet).toBe(10);
    expect(state.seats[1]!.betStreet).toBe(20);
    expect(state.seats[2]!.betStreet).toBe(0);
  });

  it("recusa passar diante de aposta e recusa aumento abaixo do mínimo", () => {
    const state = startHand(headsUp(), { rng: () => 0.2 });
    expect(legalOptions(state).check).toBe(false);
    expect(legalOptions(state).call).toBe(10);
    expect(legalOptions(state).minRaiseTo).toBe(40);
    expect(() => applyAction(state, { type: "check" })).toThrow();
    expect(() => applyAction(state, { type: "raise", to: 30 })).toThrow();
  });

  it("pagar iguala o grande blind e o grande blind ainda pode agir", () => {
    let state = startHand(headsUp(), { rng: () => 0.2 });
    state = applyAction(state, { type: "call" });
    expect(state.toAct).toBe(1);
    expect(state.seats[0]!.stack).toBe(980);
    expect(state.seats[0]!.betStreet).toBe(20);
    expect(legalOptions(state).check).toBe(true);
    state = applyAction(state, { type: "check" });
    expect(state.phase).toBe("reveal");
    expect(state.revealCount).toBe(3);
  });

  it("desistência entrega o pote a quem ficou", () => {
    let state = startHand(headsUp(), { rng: () => 0.2 });
    state = applyAction(state, { type: "fold" });
    expect(state.phase).toBe("showdown");
    expect(state.result?.foldedWin).toBe(true);
    expect(state.seats[1]!.stack).toBe(1010);
    expect(state.seats[0]!.stack).toBe(990);
    expect(stackSum(state)).toBe(2000);
  });

  it("gira o botão na mão seguinte", () => {
    let state = startHand(headsUp(), { rng: () => 0.2 });
    state = applyAction(state, { type: "fold" });
    state = startHand(state, { rng: () => 0.4 });
    expect(state.button).toBe(1);
    expect(state.sbSeat).toBe(1);
    expect(state.bbSeat).toBe(0);
    expect(state.toAct).toBe(1);
  });

  it("leva um royal até o showdown e paga o vencedor", () => {
    let state = startHand(headsUp(), {
      deck: parseCards("2c Ah 3d Kh Qh Jh Th 2s 9d"),
    });
    state = applyAction(state, { type: "call" });
    state = applyAction(state, { type: "check" });
    expect(state.phase).toBe("reveal");
    state = revealNext(state);
    expect(state.street).toBe("flop");
    expect(state.board.map((card: Card) => `${card.rank}${card.suit}`)).toEqual(["12h", "11h", "10h"]);
    state = applyAction(state, { type: "check" });
    state = applyAction(state, { type: "check" });
    state = revealNext(state);
    state = applyAction(state, { type: "check" });
    state = applyAction(state, { type: "check" });
    state = revealNext(state);
    state = applyAction(state, { type: "check" });
    state = applyAction(state, { type: "check" });
    expect(state.phase).toBe("showdown");
    expect(state.result?.foldedWin).toBe(false);
    expect(state.result?.shown.find((hand) => hand.seatId === "hero")?.category).toBe("royal-flush");
    expect(state.seats[0]!.stack).toBe(1020);
    expect(state.seats[1]!.stack).toBe(980);
    expect(stackSum(state)).toBe(2000);
  });

  it("paga side pots no all-in de três stacks diferentes", () => {
    const table = three();
    table.seats[0]!.stack = 80;
    table.seats[1]!.stack = 200;
    table.seats[2]!.stack = 500;
    let state = startHand(table, { rng: () => 0.1 });
    state.seats[0]!.hole = [parseCards("As")[0]!, parseCards("Ah")[0]!];
    state.seats[1]!.hole = [parseCards("Ks")[0]!, parseCards("Kh")[0]!];
    state.seats[2]!.hole = [parseCards("Qs")[0]!, parseCards("Qh")[0]!];
    state.deck = parseCards("9c 2d 8s Jc 4h");

    expect(state.toAct).toBe(2);
    state = applyAction(state, { type: "all-in" });
    state = applyAction(state, { type: "all-in" });
    state = applyAction(state, { type: "all-in" });
    expect(state.phase).toBe("reveal");
    state = revealNext(state);
    state = revealNext(state);
    state = revealNext(state);

    expect(state.phase).toBe("showdown");
    expect(state.seats[0]!.stack).toBe(240);
    expect(state.seats[1]!.stack).toBe(240);
    expect(state.seats[2]!.stack).toBe(300);
    expect(stackSum(state)).toBe(780);
    expect(state.result?.shown.find((hand) => hand.seatId === "hero")?.category).toBe("pair");
  });
});

describe("bots e conservação de fichas", () => {
  it("o conservador larga 72o e o agressivo aumenta com ases", () => {
    let state = startHand(
      createTable({ opponents: [{ name: "Vera", style: "conservador" }] }),
      { rng: () => 0.2 },
    );
    state = applyAction(state, { type: "raise", to: 60 });
    state.seats[state.toAct!]!.hole = [parseCards("7c")[0]!, parseCards("2d")[0]!];
    expect(decideBot(state, () => 0.99).type).toBe("fold");

    let aggressive = startHand(
      createTable({ opponents: [{ name: "Caio", style: "agressivo" }] }),
      { rng: () => 0.2 },
    );
    aggressive = applyAction(aggressive, { type: "call" });
    aggressive.seats[aggressive.toAct!]!.hole = [parseCards("As")[0]!, parseCards("Ah")[0]!];
    expect(decideBot(aggressive, () => 0.5).type).toBe("raise");
  });

  it("conserva fichas ao longo de várias mãos aleatórias", () => {
    const rng = mulberry32(7);
    const seats = 3;
    let state = startHand(
      createTable({
        opponents: [
          { name: "Vera", style: "conservador" },
          { name: "Caio", style: "agressivo" },
        ],
      }),
      { rng },
    );
    const bankroll = 1000 * seats;
    let hands = 0;
    let guard = 0;
    while (hands < 25 && guard < 8000) {
      guard += 1;
      if (state.phase === "showdown") {
        expect(stackSum(state)).toBe(bankroll);
        hands += 1;
        state = startHand(state, { rng });
        if (state.phase === "session-over") break;
      } else if (state.phase === "reveal") {
        state = revealNext(state);
      } else if (state.phase === "betting") {
        state = applyAction(state, choose(state, rng));
      } else break;
    }
    expect(hands).toBeGreaterThan(3);
    const inPlay = state.phase === "betting" || state.phase === "reveal";
    const chips = inPlay
      ? stackSum(state) + state.seats.reduce((sum, seat) => sum + seat.committed, 0)
      : stackSum(state);
    expect(chips).toBe(bankroll);
  });
});
