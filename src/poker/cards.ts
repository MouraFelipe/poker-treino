import type { Card, Rank, Suit } from "./types";

export const SUITS: readonly Suit[] = ["s", "h", "d", "c"];
export const RANKS: readonly Rank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

const RANK_FROM_CHAR: Record<string, Rank> = {
  A: 14,
  K: 13,
  Q: 12,
  J: 11,
  T: 10,
  "2": 2,
  "3": 3,
  "4": 4,
  "5": 5,
  "6": 6,
  "7": 7,
  "8": 8,
  "9": 9,
};

export function makeDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) deck.push({ rank, suit });
  }
  return deck;
}

/** Fisher–Yates. Returns a new array. */
export function shuffle(deck: readonly Card[], rng: () => number = Math.random): Card[] {
  const cards = deck.slice();
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const a = cards[i]!;
    cards[i] = cards[j]!;
    cards[j] = a;
  }
  return cards;
}

export function parseCard(token: string): Card {
  const text = token.trim();
  const suit = text.slice(-1) as Suit;
  const rankText = text.slice(0, -1).toUpperCase();
  if (!SUITS.includes(suit)) throw new Error(`Naipe inválido: ${token}`);
  const rank = RANK_FROM_CHAR[rankText];
  if (!rank) throw new Error(`Carta inválida: ${token}`);
  return { rank, suit };
}

export function parseCards(text: string): Card[] {
  return text.trim().split(/\s+/).map(parseCard);
}

export function cardKey(card: Card): string {
  return `${card.rank}${card.suit}`;
}

export function rankGlyph(rank: number): string {
  if (rank === 14) return "A";
  if (rank === 13) return "K";
  if (rank === 12) return "Q";
  if (rank === 11) return "J";
  if (rank === 10) return "10";
  return String(rank);
}

export function suitGlyph(suit: Suit): string {
  if (suit === "s") return "♠";
  if (suit === "h") return "♥";
  if (suit === "d") return "♦";
  return "♣";
}

export function isRed(suit: Suit): boolean {
  return suit === "h" || suit === "d";
}

const RANK_NAME: Record<number, string> = {
  14: "Ás",
  13: "Rei",
  12: "Dama",
  11: "Valete",
  10: "Dez",
  9: "Nove",
  8: "Oito",
  7: "Sete",
  6: "Seis",
  5: "Cinco",
  4: "Quatro",
  3: "Três",
  2: "Dois",
};

const SUIT_NAME: Record<Suit, string> = {
  s: "espadas",
  h: "copas",
  d: "ouros",
  c: "paus",
};

export function cardName(card: Card): string {
  return `${RANK_NAME[card.rank]} de ${SUIT_NAME[card.suit]}`;
}

const RANK_PLURAL: Record<number, string> = {
  14: "ases",
  13: "reis",
  12: "damas",
  11: "valetes",
  10: "dez",
  9: "noves",
  8: "oitos",
  7: "setes",
  6: "seis",
  5: "cincos",
  4: "quatros",
  3: "três",
  2: "dois",
};

export function rankPlural(rank: number): string {
  return RANK_PLURAL[rank] ?? String(rank);
}

export function rankSingular(rank: number): string {
  return RANK_NAME[rank] ?? String(rank);
}
