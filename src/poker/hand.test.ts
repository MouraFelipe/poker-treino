import { describe, expect, it } from "vitest";
import { parseCards } from "./cards";
import { compareHands, evaluate, handLabel } from "./hand";

function best(text: string) {
  return evaluate(parseCards(text));
}

describe("avaliação de mãos", () => {
  it("reconhece royal flush e o coloca acima de straight flush", () => {
    const royal = best("Ah Kh Qh Jh Th");
    const steel = best("9c 8c 7c 6c 5c");
    expect(royal.category).toBe("royal-flush");
    expect(handLabel(royal)).toBe("Royal flush");
    expect(compareHands(royal, steel)).toBeGreaterThan(0);
  });

  it("não chama a roda de royal quando ela é straight flush", () => {
    const wheel = best("Ah 2h 3h 4h 5h");
    expect(wheel.category).toBe("straight-flush");
    expect(wheel.kickers[0]).toBe(5);
  });

  it("quadra perde para straight flush e ganha de full house", () => {
    const straightFlush = best("6s 5s 4s 3s 2s");
    const quads = best("As Ad Ah Ac Kd");
    const boat = best("Ks Kh Kd Qc Qd");
    expect(compareHands(straightFlush, quads)).toBeGreaterThan(0);
    expect(compareHands(quads, boat)).toBeGreaterThan(0);
    expect(quads.category).toBe("four");
  });

  it("full house de ases vence full house de reis", () => {
    const aces = best("As Ah Ad Ks Kh");
    const kings = best("Kd Kc Kh As Ad");
    expect(aces.category).toBe("full-house");
    expect(compareHands(aces, kings)).toBeGreaterThan(0);
  });

  it("flush vence sequência, e a sequência até o seis vence a roda", () => {
    const flush = best("2h 5h 7h 9h Kh");
    const straight = best("9c 8d 7s 6h 5c");
    const six = best("6c 5d 4s 3h 2c");
    const wheel = best("Ah 2d 3c 4s 5h");
    expect(compareHands(flush, straight)).toBeGreaterThan(0);
    expect(wheel.category).toBe("straight");
    expect(wheel.kickers[0]).toBe(5);
    expect(compareHands(six, wheel)).toBeGreaterThan(0);
  });

  it("desempata dois pares e pares pelo kicker", () => {
    const acesAndKings = best("As Ad Ks Kd 2c");
    const acesAndQueens = best("Ah Ac Qs Qd Kc");
    expect(compareHands(acesAndKings, acesAndQueens)).toBeGreaterThan(0);

    const aceKing = best("As Ah Kd Qc Jc");
    const aceJack = best("Ad Ac Js Td 9c");
    expect(compareHands(aceKing, aceJack)).toBeGreaterThan(0);
    expect(handLabel(aceKing)).toBe("Par de ases");
  });

  it("escolhe a melhor mão de 5 cartas entre 7", () => {
    const trips = best("As Kd Ah Ad 9c 2d 7s");
    expect(trips.category).toBe("three");
    expect(handLabel(trips)).toBe("Trinca de ases");

    const boardRoyal = best("2c 3d Ah Kh Qh Jh Th");
    expect(boardRoyal.category).toBe("royal-flush");

    const twoPair = best("Qs Qd Ah Ad 2c 3s 4d");
    expect(twoPair.category).toBe("two-pair");
    expect(twoPair.kickers[0]).toBe(14);
    expect(twoPair.kickers[1]).toBe(12);
  });

  it("empata mãos idênticas e recusa tamanho inválido", () => {
    const a = best("9h 8d 7s 6c 5h");
    const b = best("9c 8s 7d 6h 5d");
    expect(compareHands(a, b)).toBe(0);
    expect(() => best("As Kd")).toThrow();
  });
});
