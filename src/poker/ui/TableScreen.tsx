import { useEffect, useState } from "react";
import { decideBot } from "../bots";
import { formatChips, STREET_NOTE, TUTORIAL } from "../copy";
import {
  applyAction,
  createTable,
  legalOptions,
  potCenter,
  potTotal,
  revealNext,
  seatBadges,
  startHand,
  streetLabel,
} from "../engine";
import { estimateEquity, type EquityResult } from "../equity";
import { suggestHint, type Hint } from "../hint";
import { recordHand, saveStats, type Stats } from "../stats";
import type { Action, OpponentSpec, TableState } from "../types";
import { HoleCards, PlayingCard } from "./Cards";
import { GuideSheet } from "./GuideSheet";
import { StatsSheet } from "./StatsSheet";

const TUTORIAL_KEY = "feltro-tutorial-seen";
const EQUITY_KEY = "feltro-equity";
const recordedHands = new Set<string>();

export function TableScreen({
  opponents,
  tableId,
  stats,
  onStats,
  onLeave,
}: {
  opponents: OpponentSpec[];
  tableId: number;
  stats: Stats;
  onStats: (stats: Stats) => void;
  onLeave: () => void;
}) {
  const [table, setTable] = useState<TableState | null>(null);
  const [equityOn, setEquityOn] = useState(true);
  const [equity, setEquity] = useState<EquityResult | null>(null);
  const [equityBusy, setEquityBusy] = useState(false);
  const [tutorialStep, setTutorialStep] = useState<number | null>(null);
  const [hint, setHint] = useState<Hint | null>(null);
  const [raiseTo, setRaiseTo] = useState<number | null>(null);
  const [menu, setMenu] = useState(false);
  const [panel, setPanel] = useState<null | "guide" | "stats">(null);

  useEffect(() => {
    setEquityOn(localStorage.getItem(EQUITY_KEY) !== "0");
    if (localStorage.getItem(TUTORIAL_KEY) !== "1") setTutorialStep(0);
    setTable(startHand(createTable({ opponents })));
    // Opponents are fixed for this mounted table.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const paused = tutorialStep != null || hint != null || raiseTo != null || menu || panel != null;

  useEffect(() => {
    if (!table || paused || table.phase !== "betting" || table.toAct == null) return;
    const seat = table.seats[table.toAct];
    if (!seat || seat.human) return;
    const timer = window.setTimeout(() => {
      setTable((current) => {
        if (!current || current.phase !== "betting" || current.toAct == null) return current;
        if (current.seats[current.toAct]?.human) return current;
        try {
          return applyAction(current, decideBot(current));
        } catch {
          return current;
        }
      });
    }, 700);
    return () => window.clearTimeout(timer);
  }, [table, paused]);

  useEffect(() => {
    if (!table || paused || table.phase !== "reveal") return;
    const timer = window.setTimeout(() => {
      setTable((current) => {
        if (!current || current.phase !== "reveal") return current;
        try {
          return revealNext(current);
        } catch {
          return current;
        }
      });
    }, 850);
    return () => window.clearTimeout(timer);
  }, [table, paused]);

  useEffect(() => {
    if (!table || table.phase !== "showdown" || !table.result) return;
    const key = `${tableId}-${table.handNo}`;
    if (recordedHands.has(key)) return;
    recordedHands.add(key);
    const heroSeat = table.seats[0]!;
    const net = heroSeat.stack - heroSeat.stackStart;
    const next = recordHand(stats, {
      heroWon: net > 0,
      heroLost: net < 0,
      heroFolded: heroSeat.folded,
      heroAllIn: heroSeat.wentAllIn,
      showdown: !table.result.foldedWin && !heroSeat.folded,
      net,
      pot: table.result.pot,
      heroStack: heroSeat.stack,
    });
    saveStats(next);
    onStats(next);
  }, [table, stats, onStats]);

  const hero = table?.seats[0];
  const boardKey = table ? `${table.handNo}-${table.board.length}-${table.street}` : "";
  const opponentsInHand = table
    ? table.seats.filter((seat) => !seat.human && !seat.folded && seat.hole).length
    : 0;

  useEffect(() => {
    if (!equityOn || !table || !hero?.hole || hero.folded) {
      setEquity(null);
      return;
    }
    if (table.phase === "showdown" || table.phase === "session-over" || opponentsInHand < 1) {
      setEquity(null);
      return;
    }
    let cancel = false;
    setEquityBusy(true);
    const timer = window.setTimeout(() => {
      const result = estimateEquity(hero.hole!, table.board, opponentsInHand, 280);
      if (!cancel) {
        setEquity(result);
        setEquityBusy(false);
      }
    }, 30);
    return () => {
      cancel = true;
      window.clearTimeout(timer);
    };
  }, [equityOn, boardKey, opponentsInHand, hero?.folded, table?.phase]);

  function act(action: Action) {
    setRaiseTo(null);
    setHint(null);
    setTable((current) => {
      if (!current) return current;
      try {
        return applyAction(current, action);
      } catch (error) {
        console.error(error);
        return current;
      }
    });
  }

  function toggleEquity() {
    setEquityOn((value) => {
      const next = !value;
      localStorage.setItem(EQUITY_KEY, next ? "1" : "0");
      return next;
    });
  }

  function finishTutorial() {
    localStorage.setItem(TUTORIAL_KEY, "1");
    setTutorialStep(null);
  }

  function askHint() {
    if (!table || !hero?.hole) return;
    const sample =
      equity && equityOn
        ? equity
        : estimateEquity(
            hero.hole,
            table.board,
            Math.max(1, opponentsInHand),
            220,
          );
    setHint(suggestHint(table, sample.equity));
  }

  if (!table || !hero) {
    return (
      <main className="grid min-h-dvh place-items-center px-6 text-ivory">
        <p className="font-display text-3xl">Preparando a mesa…</p>
      </main>
    );
  }

  const options = legalOptions(table, heroIndex(table));
  const heroTurn = table.phase === "betting" && table.toAct === 0 && !hero.folded;
  const shown = new Map(table.result?.shown.map((hand) => [hand.seatId, hand]) ?? []);
  const center = potCenter(table);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col">
      <header className="flex items-center gap-3 px-4 pt-4">
        <button type="button" className="btn-ghost shrink-0 px-3" onClick={() => setMenu(true)}>
          Menu
        </button>
        <div className="min-w-0 flex-1">
          <p className="font-display text-xl leading-none text-ivory">
            {table.phase === "showdown" ? "Showdown" : streetLabel(table.street)}
          </p>
          <p className="truncate text-sm text-ivory/70">
            {table.phase === "session-over"
              ? "Fim da mesa"
              : table.phase === "showdown"
                ? "A mão acabou."
                : STREET_NOTE[table.street]}
          </p>
        </div>
        <p className="text-right">
          <span className="block text-xs tracking-wide text-ivory/60 uppercase">Pote</span>
          <span className="font-semibold text-gold tabular-nums">{formatChips(potTotal(table))}</span>
        </p>
      </header>

      <section className="felt-table mx-3 mt-3" aria-label="Mesa">
        <div className={`grid gap-2 ${opponentCols(opponents.length)}`}>
          {table.seats.slice(1).map((seat, index) => {
            const seatIndex = index + 1;
            const reveal = shown.get(seat.id);
            return (
              <div
                key={seat.id}
                className={`seat ${table.toAct === seatIndex ? "seat-active" : ""} ${seat.folded ? "seat-out" : ""}`}
              >
                {seat.hole && !seat.folded ? (
                  <HoleCards cards={seat.hole} hidden={!reveal} size="sm" />
                ) : (
                  <p className="text-xs text-ivory/60">{seat.hole ? "desistiu" : "fora"}</p>
                )}
                <p className="mt-1 truncate text-sm font-semibold text-ivory">{seat.name}</p>
                <p className="text-xs text-ivory/75 tabular-nums">{formatChips(seat.stack)}</p>
                <p className="text-xs text-gold">{seatBadges(table, seatIndex)}</p>
                {seat.betStreet > 0 ? <span className="chip mt-1">{formatChips(seat.betStreet)}</span> : null}
              </div>
            );
          })}
        </div>
        <div className="mt-3 flex min-h-16 items-center justify-center gap-1">
          {table.board.length === 0 ? (
            <p className="text-sm text-ivory/70">
              {table.phase === "showdown" ? "Sem cartas comunitárias" : "À espera do flop"}
            </p>
          ) : (
            table.board.map((card, index) => (
              <PlayingCard key={`${card.rank}${card.suit}${index}`} card={card} size="md" />
            ))
          )}
        </div>
        {center > 0 ? <p className="mt-2 text-center text-sm text-gold tabular-nums">{formatChips(center)} no centro</p> : null}
      </section>

      <section className="px-4 py-3" aria-label="Suas cartas">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-sm text-gold">{seatBadges(table, 0) || "Você"}</p>
            <p className="font-semibold text-ivory">Você · {formatChips(hero.stack)}</p>
            {hero.betStreet > 0 ? <span className="chip mt-1">{formatChips(hero.betStreet)}</span> : null}
          </div>
          <HoleCards cards={hero.hole} hidden={false} size="lg" />
        </div>
      </section>

      <div className="px-4">
        <div className="flex items-center justify-between gap-3">
          <button type="button" className="text-btn" aria-pressed={equityOn} onClick={toggleEquity}>
            {equityOn ? "Equidade ligada" : "Equidade desligada"}
          </button>
          <button type="button" className="text-btn" onClick={askHint} disabled={!heroTurn}>
            Dica
          </button>
        </div>
        {equityOn ? (
          <p className="mt-1 text-sm text-pretty text-ivory/75">
            <span className="mr-2 text-2xl font-semibold text-ivory tabular-nums">
              {equityBusy || !equity ? "…" : `${Math.round(equity.equity)}%`}
            </span>
            Contra mãos aleatórias, não contra os bots.
            {equity && !equityBusy ? ` Vitória ${Math.round(equity.win)}%, empate ${Math.round(equity.tie)}%.` : ""}
          </p>
        ) : null}
        <p className="mt-2 min-h-10 text-sm text-pretty text-ivory/80" aria-live="polite">
          {table.actions[table.actions.length - 1] ?? "A mão começou."}
        </p>
      </div>

      <div className="dock mt-auto">
        {table.phase === "session-over" ? (
          <SessionOver heroStack={hero.stack} onAgain={() => restart(opponents, setTable)} onLeave={onLeave} />
        ) : table.phase === "showdown" && table.result ? (
          <Showdown
            table={table}
            onNext={() => setTable((current) => (current ? startHand(current) : current))}
          />
        ) : (
          <ActionDock
            heroTurn={heroTurn}
            folded={hero.folded}
            waiting={waitingLabel(table)}
            options={options}
            stack={hero.stack}
            onAct={act}
            onRaise={() => {
              if (options.minRaiseTo == null || options.maxRaiseTo == null) return;
              if (options.minRaiseTo === options.maxRaiseTo) {
                act(options.maxRaiseTo === hero.betStreet + hero.stack ? { type: "all-in" } : { type: "raise", to: options.minRaiseTo });
                return;
              }
              setRaiseTo(options.minRaiseTo);
            }}
          />
        )}
      </div>

      {raiseTo != null && options.minRaiseTo != null && options.maxRaiseTo != null ? (
        <RaiseSheet
          amount={raiseTo}
          min={options.minRaiseTo}
          max={options.maxRaiseTo}
          streetBet={hero.betStreet}
          currentBet={table.currentBet}
          pot={potTotal(table)}
          toCall={options.toCall}
          bigBlind={table.bb}
          onChange={setRaiseTo}
          onClose={() => setRaiseTo(null)}
          onConfirm={() => act(raiseTo >= hero.betStreet + hero.stack ? { type: "all-in" } : { type: "raise", to: raiseTo })}
        />
      ) : null}

      {hint ? (
        <div className="scrim" onClick={() => setHint(null)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="hint-title" onClick={(event) => event.stopPropagation()}>
            <p className="text-sm font-medium text-rail/60">Sugestão</p>
            <h2 id="hint-title" className="font-display text-3xl text-rail">
              {hint.title}
            </h2>
            <p className="mt-2 text-pretty text-rail/80">{hint.body}</p>
            <button type="button" className="btn-ink mt-4 w-full" onClick={() => setHint(null)}>
              Entendi
            </button>
          </div>
        </div>
      ) : null}

      {tutorialStep != null ? (
        <div className="scrim">
          <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="tutorial-title">
            <p className="text-sm font-medium text-rail/60">
              Primeira partida · {tutorialStep + 1} de {TUTORIAL.length}
            </p>
            <h2 id="tutorial-title" className="font-display text-3xl text-balance text-rail">
              {TUTORIAL[tutorialStep]!.title}
            </h2>
            <p className="mt-2 text-pretty text-rail/80">{TUTORIAL[tutorialStep]!.body}</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button type="button" className="btn-quiet" onClick={finishTutorial}>
                Pular
              </button>
              <button
                type="button"
                className="btn-gold"
                onClick={() => {
                  if (tutorialStep >= TUTORIAL.length - 1) finishTutorial();
                  else setTutorialStep(tutorialStep + 1);
                }}
              >
                {tutorialStep >= TUTORIAL.length - 1 ? "Jogar" : "Próximo"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {menu ? (
        <div className="scrim" onClick={() => setMenu(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="menu-title" onClick={(event) => event.stopPropagation()}>
            <h2 id="menu-title" className="font-display text-3xl text-rail">
              Mesa
            </h2>
            <div className="mt-4 flex flex-col gap-2">
              <button type="button" className="btn-ink" onClick={() => { setMenu(false); setPanel("guide"); }}>
                Guia rápido
              </button>
              <button type="button" className="btn-ink" onClick={() => { setMenu(false); setPanel("stats"); }}>
                Estatísticas
              </button>
              <button type="button" className="btn-ink" onClick={() => { setMenu(false); setTutorialStep(0); }}>
                Ver tutorial
              </button>
              <button type="button" className="btn-danger" onClick={onLeave}>
                Sair da mesa
              </button>
              <button type="button" className="btn-quiet" onClick={() => setMenu(false)}>
                Voltar ao jogo
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {panel === "guide" ? <GuideSheet onClose={() => setPanel(null)} /> : null}
      {panel === "stats" ? (
        <StatsSheet stats={stats} onChange={onStats} onClose={() => setPanel(null)} />
      ) : null}
    </main>
  );
}

function heroIndex(table: TableState): number {
  return table.seats.findIndex((seat) => seat.human);
}

function opponentCols(count: number): string {
  if (count <= 1) return "grid-cols-1";
  if (count === 2) return "grid-cols-2";
  if (count === 3) return "grid-cols-3";
  return "grid-cols-4";
}

function waitingLabel(table: TableState): string {
  if (table.phase === "reveal") {
    if (table.board.length === 0) return "Abrindo o flop…";
    if (table.board.length === 3) return "Abrindo o turn…";
    return "Abrindo o river…";
  }
  if (table.toAct == null) return "A mesa resolve a mão…";
  const seat = table.seats[table.toAct];
  if (!seat || seat.human) return "Sua vez.";
  return `${seat.name} está pensando…`;
}

function restart(opponents: OpponentSpec[], setTable: (state: TableState) => void) {
  setTable(startHand(createTable({ opponents })));
}

function ActionDock({
  heroTurn,
  folded,
  waiting,
  options,
  stack,
  onAct,
  onRaise,
}: {
  heroTurn: boolean;
  folded: boolean;
  waiting: string;
  options: ReturnType<typeof legalOptions>;
  stack: number;
  onAct: (action: Action) => void;
  onRaise: () => void;
}) {
  if (!heroTurn) {
    return <p className="py-6 text-center text-pretty text-ivory/80">{folded ? "Você desistiu. Os bots terminam a mão." : waiting}</p>;
  }
  const callIsAllIn = options.call > 0 && options.call >= stack;
  const showAllIn = options.maxRaiseTo != null && !callIsAllIn;
  return (
    <div className="grid grid-cols-2 gap-2">
      {options.fold ? (
        <button type="button" className="btn-danger" onClick={() => onAct({ type: "fold" })}>
          Desistir
        </button>
      ) : null}
      {options.check ? (
        <button type="button" className="btn-ivory" onClick={() => onAct({ type: "check" })}>
          Passar
        </button>
      ) : null}
      {options.call > 0 ? (
        <button type="button" className="btn-ivory" onClick={() => onAct(callIsAllIn ? { type: "all-in" } : { type: "call" })}>
          {callIsAllIn ? "All-in" : `Pagar ${formatChips(options.call)}`}
        </button>
      ) : null}
      {options.minRaiseTo != null ? (
        <button type="button" className="btn-gold" onClick={onRaise}>
          Aumentar
        </button>
      ) : null}
      {showAllIn ? (
        <button type="button" className="btn-outline" onClick={() => onAct({ type: "all-in" })}>
          All-in
        </button>
      ) : null}
    </div>
  );
}

function RaiseSheet({
  amount,
  min,
  max,
  streetBet,
  currentBet,
  pot,
  toCall,
  bigBlind,
  onChange,
  onClose,
  onConfirm,
}: {
  amount: number;
  min: number;
  max: number;
  streetBet: number;
  currentBet: number;
  pot: number;
  toCall: number;
  bigBlind: number;
  onChange: (value: number) => void;
  onClose: () => void;
  onConfirm: () => void;
}) {
  function clamp(value: number) {
    return Math.min(max, Math.max(min, value));
  }
  const presets = [
    { label: "Mínimo", value: min },
    { label: "2×", value: clamp(currentBet === 0 ? bigBlind * 2 : currentBet * 2) },
    { label: "Pote", value: clamp(currentBet === 0 ? Math.max(bigBlind, pot) : currentBet + pot + toCall) },
    { label: "All-in", value: max },
  ];
  return (
    <div className="scrim" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="raise-title" onClick={(event) => event.stopPropagation()}>
        <h2 id="raise-title" className="font-display text-3xl text-rail">
          Aumentar para
        </h2>
        <p className="font-display text-5xl text-rail tabular-nums">{formatChips(amount)}</p>
        <p className="text-sm text-rail/70">Custa {formatChips(Math.max(0, amount - streetBet))} fichas.</p>
        <input
          className="mt-4 w-full accent-rail"
          type="range"
          min={min}
          max={max}
          step={1}
          value={amount}
          aria-label="Valor do aumento"
          onChange={(event) => onChange(Number(event.target.value))}
        />
        <div className="mt-3 grid grid-cols-4 gap-2">
          {presets.map((preset) => (
            <button key={preset.label} type="button" className="btn-quiet" onClick={() => onChange(preset.value)}>
              {preset.label}
            </button>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" className="btn-quiet" onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className="btn-gold" onClick={onConfirm}>
            Confirmar
          </button>
        </div>
      </div>
    </div>
  );
}

function Showdown({ table, onNext }: { table: TableState; onNext: () => void }) {
  const hero = table.seats[0]!;
  const net = hero.stack - hero.stackStart;
  const alive = table.seats.filter((seat) => seat.stack > 0).length;
  return (
    <div>
      <p className={`font-display text-3xl text-balance tabular-nums ${net >= 0 ? "text-gold" : "text-crimson"}`}>
        {net > 0 ? "Você ganhou " : net < 0 ? "Você perdeu " : "Você empatou "}
        {formatChips(Math.abs(net))}
      </p>
      <p className="mt-1 text-sm text-pretty text-ivory/75">{table.result?.summary}</p>
      {table.result && !table.result.foldedWin ? (
        <ul className="mt-3 flex flex-col gap-2">
          {table.result.shown.map((hand) => {
            const seat = table.seats.find((item) => item.id === hand.seatId);
            return (
              <li key={hand.seatId} className="flex items-center gap-2">
                <HoleCards cards={hand.hole} hidden={false} size="sm" />
                <span className="text-sm text-ivory/85">
                  {seat?.name}: {hand.label}
                </span>
              </li>
            );
          })}
        </ul>
      ) : null}
      <button type="button" className="btn-gold mt-4 w-full" onClick={onNext}>
        {alive < 2 ? "Ver o fim da mesa" : "Próxima mão"}
      </button>
    </div>
  );
}

function SessionOver({
  heroStack,
  onAgain,
  onLeave,
}: {
  heroStack: number;
  onAgain: () => void;
  onLeave: () => void;
}) {
  return (
    <div>
      <p className="font-display text-2xl text-balance text-ivory">
        {heroStack > 0 ? "Você ficou com as fichas da mesa." : "Suas fichas acabaram."}
      </p>
      <p className="mt-1 text-sm text-pretty text-ivory/75">Todo mundo recomeça com 1.000. As estatísticas continuam salvas.</p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button type="button" className="btn-ghost" onClick={onLeave}>
          Início
        </button>
        <button type="button" className="btn-gold" onClick={onAgain}>
          Nova mesa
        </button>
      </div>
    </div>
  );
}
