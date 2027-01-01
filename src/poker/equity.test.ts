import { describe, expect, it } from "vitest";
import { parseCard, parseCards } from "./cards";
import { suggestHint } from "./hint";
import { estimateEquity } from "./equity";
import { applyAction, createTable, startHand } from "./engine";
import { parseBackup, recordHand, emptyStats } from "./stats";

describe("equidade, dica e backup", () => {
  it("dá 100% a um royal já formado e 50% quando a mesa empata todo mundo", () => {
    const royal = estimateEquity(
      [parseCard("Ah"), parseCard("Kh")],
      parseCards("Qh Jh Th"),
      1,
      40,
      () => 0.3,
    );
    expect(royal.equity).toBe(100);
    expect(royal.win).toBe(100);

    const board = estimateEquity(
      [parseCard("2c"), parseCard("3d")],
      parseCards("Ah Kh Qh Jh Th"),
      1,
      20,
      () => 0.4,
    );
    expect(board.win).toBe(0);
    expect(board.tie).toBe(100);
    expect(board.equity).toBe(50);
  });

  it("a dica desiste quando a equidade não paga o preço", () => {
    let state = startHand(createTable({ opponents: [{ name: "Vera", style: "agressivo" }] }), {
      rng: () => 0.2,
    });
    state = applyAction(state, { type: "call" });
    state = applyAction(state, { type: "raise", to: 200 });
    const hint = suggestHint(state, 12);
    expect(hint.action).toBe("fold");
    expect(hint.body).toContain("equidade");
  });

  it("aceita um backup válido e rejeita lixo", () => {
    const saved = recordHand(emptyStats(), {
      heroWon: true,
      heroLost: false,
      heroFolded: false,
      heroAllIn: false,
      showdown: true,
      net: 40,
      pot: 80,
      heroStack: 1040,
    });
    const parsed = parseBackup(JSON.stringify(saved));
    expect(parsed?.hands).toBe(1);
    expect(parsed?.chipsNet).toBe(40);
    expect(parseBackup("{")).toBeNull();
    expect(parseBackup(JSON.stringify({ version: 2 }))).toBeNull();
  });
});
