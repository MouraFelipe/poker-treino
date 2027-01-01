import { useRef, useState } from "react";
import { formatChips } from "../copy";
import { emptyStats, parseBackup, saveStats, serializeStats, type Stats } from "../stats";

export function StatsSheet({
  stats,
  onChange,
  onClose,
}: {
  stats: Stats;
  onChange: (stats: Stats) => void;
  onClose: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const winRate = stats.hands > 0 ? Math.round((stats.wins / stats.hands) * 100) : 0;

  function exportBackup() {
    const blob = new Blob([serializeStats(stats)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "feltro-backup.json";
    link.click();
    URL.revokeObjectURL(url);
    setMessage("Backup baixado neste aparelho.");
  }

  function importBackup(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseBackup(String(reader.result ?? ""));
      if (!parsed) {
        setMessage("Esse arquivo não é um backup do Feltro.");
        return;
      }
      saveStats(parsed);
      onChange(parsed);
      setMessage("Backup importado. Os números daqui foram substituídos.");
    };
    reader.readAsText(file);
  }

  function clearStats() {
    const fresh = emptyStats();
    saveStats(fresh);
    onChange(fresh);
    setConfirmClear(false);
    setMessage("Estatísticas zeradas neste aparelho.");
  }

  const rows = [
    ["Mãos", formatChips(stats.hands)],
    ["Vitórias", formatChips(stats.wins)],
    ["Derrotas", formatChips(stats.losses)],
    ["Taxa de vitória", stats.hands ? `${winRate}%` : "—"],
    ["Showdowns", formatChips(stats.showdowns)],
    ["Desistências", formatChips(stats.folds)],
    ["All-ins", formatChips(stats.allIns)],
    ["Fichas no saldo", formatSigned(stats.chipsNet)],
    ["Maior pote", formatChips(stats.biggestPot)],
    ["Melhor stack", formatChips(stats.bestStack)],
    ["Mesas", formatChips(stats.tables)],
  ];

  return (
    <div className="scrim" onClick={onClose}>
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="stats-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-rail/60">Neste aparelho</p>
            <h2 id="stats-title" className="font-display text-3xl text-balance text-rail">
              Estatísticas
            </h2>
          </div>
          <button type="button" className="btn-quiet" onClick={onClose}>
            Fechar
          </button>
        </div>
        <dl className="grid grid-cols-2 gap-3">
          {rows.map(([label, value]) => (
            <div key={label} className="stat-tile">
              <dt className="text-sm text-rail/70">{label}</dt>
              <dd className="text-xl font-semibold text-rail tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button type="button" className="btn-gold" onClick={exportBackup}>
            Exportar
          </button>
          <button type="button" className="btn-ink" onClick={() => fileRef.current?.click()}>
            Importar
          </button>
        </div>
        <input
          ref={fileRef}
          className="sr-only"
          type="file"
          accept="application/json,.json"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) importBackup(file);
            event.target.value = "";
          }}
        />
        {confirmClear ? (
          <div className="mt-4 flex flex-col gap-2">
            <p className="text-sm text-rail">Apagar os números salvos neste aparelho?</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className="btn-danger" onClick={clearStats}>
                Zerar
              </button>
              <button type="button" className="btn-quiet" onClick={() => setConfirmClear(false)}>
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="btn-quiet mt-3 w-full" onClick={() => setConfirmClear(true)}>
            Zerar estatísticas
          </button>
        )}
        {message ? <p className="mt-3 text-sm text-pretty text-rail/80">{message}</p> : null}
      </div>
    </div>
  );
}

function formatSigned(value: number): string {
  const text = formatChips(Math.abs(value));
  if (value > 0) return `+${text}`;
  if (value < 0) return `−${text}`;
  return text;
}
