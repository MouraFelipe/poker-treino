import { useEffect, useState } from "react";
import type { OpponentSpec } from "../types";
import { loadStats, recordTable, saveStats, type Stats } from "../stats";
import { GuideSheet } from "./GuideSheet";
import { HomeScreen } from "./HomeScreen";
import { StatsSheet } from "./StatsSheet";
import { TableScreen } from "./TableScreen";

export function App() {
  const [stats, setStats] = useState<Stats>(() => loadStats());
  const [setup, setSetup] = useState<OpponentSpec[] | null>(null);
  const [session, setSession] = useState(0);
  const [panel, setPanel] = useState<null | "guide" | "stats">(null);

  useEffect(() => {
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
    const base = import.meta.env.BASE_URL || "/";
    navigator.serviceWorker.register(`${base}sw.js`).catch(() => undefined);
  }, []);

  useEffect(() => {
    setStats(loadStats());
  }, []);

  return (
    <div className="app-shell">
      {setup ? (
        <TableScreen
          key={session}
          tableId={session}
          opponents={setup}
          stats={stats}
          onStats={(next) => {
            saveStats(next);
            setStats(next);
          }}
          onLeave={() => setSetup(null)}
        />
      ) : (
        <HomeScreen
          onStart={(opponents) => {
            const next = recordTable(loadStats());
            saveStats(next);
            setStats(next);
            setSetup(opponents);
            setSession((value) => value + 1);
          }}
          onGuide={() => setPanel("guide")}
          onStats={() => setPanel("stats")}
        />
      )}
      {!setup && panel === "guide" ? <GuideSheet onClose={() => setPanel(null)} /> : null}
      {!setup && panel === "stats" ? (
        <StatsSheet stats={stats} onChange={setStats} onClose={() => setPanel(null)} />
      ) : null}
    </div>
  );
}
