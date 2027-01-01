import { parseCards } from "../cards";
import { GLOSSARY, RANKING } from "../copy";
import { PlayingCard } from "./Cards";

export function GuideSheet({ onClose }: { onClose: () => void }) {
  return (
    <div className="scrim" onClick={onClose}>
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="guide-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-rail/60">Consulta rápida</p>
            <h2 id="guide-title" className="font-display text-3xl text-balance text-rail">
              Mãos e palavras
            </h2>
          </div>
          <button type="button" className="btn-quiet" onClick={onClose}>
            Fechar
          </button>
        </div>
        <ol className="flex flex-col gap-4">
          {RANKING.map((hand, index) => (
            <li key={hand.name} className="border-b border-rail/10 pb-3">
              <p className="font-semibold text-rail">
                <span className="mr-2 tabular-nums text-rail/50">{index + 1}</span>
                {hand.name}
              </p>
              <p className="text-sm text-pretty text-rail/70">{hand.detail}</p>
              <div className="mt-2 flex gap-1">
                {parseCards(hand.cards).map((card) => (
                  <PlayingCard key={`${card.rank}${card.suit}`} card={card} size="sm" />
                ))}
              </div>
            </li>
          ))}
        </ol>
        <h3 className="mt-8 font-display text-2xl text-rail">Glossário</h3>
        <dl className="mt-3 flex flex-col gap-3">
          {GLOSSARY.map((item) => (
            <div key={item.term}>
              <dt className="font-semibold text-rail">{item.term}</dt>
              <dd className="text-sm text-pretty text-rail/75">{item.text}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
