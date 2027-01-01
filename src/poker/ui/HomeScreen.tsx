import { useState } from "react";
import { BOT_NAMES, DEFAULT_STYLES, STYLE_BLURB, formatChips } from "../copy";
import { BIG_BLIND, SMALL_BLIND, STARTING_STACK, type BotStyle, type OpponentSpec } from "../types";

export function HomeScreen({
  onStart,
  onGuide,
  onStats,
}: {
  onStart: (opponents: OpponentSpec[]) => void;
  onGuide: () => void;
  onStats: () => void;
}) {
  const [count, setCount] = useState(2);
  const [styles, setStyles] = useState<BotStyle[]>([...DEFAULT_STYLES]);

  function setStyle(index: number, style: BotStyle) {
    setStyles((current) => current.map((item, itemIndex) => (itemIndex === index ? style : item)));
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 py-8">
      <p className="text-sm font-semibold tracking-widest text-gold uppercase">Texas Hold'em</p>
      <h1 className="mt-2 font-display text-6xl leading-none text-balance text-ivory">Feltro</h1>
      <p className="mt-4 text-lg text-pretty text-ivory/80">
        Treino contra bots, no seu aparelho. Fichas virtuais — sem dinheiro real, sem cadastro e sem internet.
      </p>

      <section className="felt-panel mt-8" aria-labelledby="opponents-label">
        <div className="flex items-center justify-between gap-3">
          <h2 id="opponents-label" className="font-display text-2xl text-ivory">
            Adversários
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="stepper"
              onClick={() => setCount((value) => Math.max(1, value - 1))}
              disabled={count <= 1}
              aria-label="Menos um bot"
            >
              −
            </button>
            <span className="w-6 text-center text-xl font-semibold text-ivory tabular-nums">{count}</span>
            <button
              type="button"
              className="stepper"
              onClick={() => setCount((value) => Math.min(4, value + 1))}
              disabled={count >= 4}
              aria-label="Mais um bot"
            >
              +
            </button>
          </div>
        </div>
        <ul className="mt-2">
          {BOT_NAMES.slice(0, count).map((name, index) => (
            <li key={name} className="border-t border-ivory/15 py-3">
              <p className="font-semibold text-ivory">{name}</p>
              <p className="text-sm text-ivory/70">{STYLE_BLURB[styles[index]!]}</p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {(["conservador", "agressivo"] as const).map((style) => (
                  <button
                    key={style}
                    type="button"
                    className={styles[index] === style ? "choice choice-on" : "choice"}
                    aria-pressed={styles[index] === style}
                    onClick={() => setStyle(index, style)}
                  >
                    {style === "conservador" ? "Conservador" : "Agressivo"}
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <button
        type="button"
        className="btn-gold mt-6 min-h-14 text-lg"
        onClick={() =>
          onStart(
            BOT_NAMES.slice(0, count).map((name, index) => ({
              name,
              style: styles[index]!,
            })),
          )
        }
      >
        Sentar à mesa
      </button>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" className="btn-ghost" onClick={onGuide}>
          Guia rápido
        </button>
        <button type="button" className="btn-ghost" onClick={onStats}>
          Estatísticas
        </button>
      </div>
      <p className="mt-auto pt-8 text-sm text-ivory/65">
        {formatChips(STARTING_STACK)} fichas · blinds {SMALL_BLIND}/{BIG_BLIND} · funciona offline
      </p>
    </main>
  );
}
