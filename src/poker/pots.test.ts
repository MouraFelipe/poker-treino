import { describe, expect, it } from "vitest";
import { awardSidePots, buildSidePots } from "./pots";

describe("potes laterais", () => {
  it("junta um pote único quando todos igualam", () => {
    const pots = buildSidePots([
      { id: "a", amount: 100, folded: false },
      { id: "b", amount: 100, folded: false },
      { id: "c", amount: 100, folded: false },
    ]);
    expect(pots).toEqual([{ amount: 300, eligible: ["a", "b", "c"] }]);
  });

  it("separa o side pot clássico de all-in curto", () => {
    const pots = buildSidePots([
      { id: "a", amount: 100, folded: false },
      { id: "b", amount: 300, folded: false },
      { id: "c", amount: 300, folded: false },
    ]);
    expect(pots).toEqual([
      { amount: 300, eligible: ["a", "b", "c"] },
      { amount: 400, eligible: ["b", "c"] },
    ]);
  });

  it("cria três níveis quando os all-ins são diferentes", () => {
    const pots = buildSidePots([
      { id: "a", amount: 50, folded: false },
      { id: "b", amount: 200, folded: false },
      { id: "c", amount: 500, folded: false },
    ]);
    expect(pots).toEqual([
      { amount: 150, eligible: ["a", "b", "c"] },
      { amount: 300, eligible: ["b", "c"] },
      { amount: 300, eligible: ["c"] },
    ]);
  });

  it("deixa fichas de quem desistiu no pote, sem elegibilidade", () => {
    const pots = buildSidePots([
      { id: "a", amount: 100, folded: true },
      { id: "b", amount: 100, folded: false },
      { id: "c", amount: 100, folded: false },
    ]);
    expect(pots).toEqual([{ amount: 300, eligible: ["b", "c"] }]);
  });

  it("devolve o excesso de quem desistiu para quem ainda disputa", () => {
    const pots = buildSidePots([
      { id: "a", amount: 100, folded: true },
      { id: "b", amount: 50, folded: false },
      { id: "c", amount: 50, folded: false },
    ]);
    expect(pots).toEqual([{ amount: 200, eligible: ["b", "c"] }]);
  });

  it("paga main e side para vencedores diferentes", () => {
    const pots = buildSidePots([
      { id: "a", amount: 100, folded: false },
      { id: "b", amount: 300, folded: false },
      { id: "c", amount: 300, folded: false },
    ]);
    const gains = awardSidePots(pots, { a: 30, b: 20, c: 10 }, ["a", "b", "c"]);
    expect(gains).toEqual({ a: 300, b: 400 });
  });

  it("divide o resto da ficha para quem está mais perto do botão", () => {
    const gains = awardSidePots([{ amount: 5, eligible: ["a", "b"] }], { a: 1, b: 1 }, ["b", "a"]);
    expect(gains).toEqual({ b: 3, a: 2 });
  });
});
