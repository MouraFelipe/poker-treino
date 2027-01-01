import { cardName, isRed, rankGlyph, suitGlyph } from "../cards";
import type { Card } from "../types";

export function PlayingCard({
  card,
  size = "md",
}: {
  card: Card | null;
  size?: "sm" | "md" | "lg";
}) {
  const frame = size === "lg" ? "h-20 w-14" : size === "md" ? "h-16 w-11" : "h-12 w-8 card-sm";
  if (!card) {
    return <div className={`card-back ${frame}`} aria-hidden="true" />;
  }
  return (
    <div
      className={`card-face ${frame} ${isRed(card.suit) ? "text-crimson" : "text-rail"}`}
      aria-label={cardName(card)}
      role="img"
    >
      <span className="card-rank">{rankGlyph(card.rank)}</span>
      <span className="card-suit" aria-hidden="true">
        {suitGlyph(card.suit)}
      </span>
    </div>
  );
}

export function HoleCards({
  cards,
  hidden,
  size = "sm",
}: {
  cards: [Card, Card] | null;
  hidden: boolean;
  size?: "sm" | "md" | "lg";
}) {
  if (!cards) return null;
  return (
    <div className="flex gap-1">
      <PlayingCard card={hidden ? null : cards[0]} size={size} />
      <PlayingCard card={hidden ? null : cards[1]} size={size} />
    </div>
  );
}
