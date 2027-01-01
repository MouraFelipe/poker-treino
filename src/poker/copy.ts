import type { BotStyle } from "./types";

export function formatChips(value: number): string {
  return new Intl.NumberFormat("pt-BR").format(value);
}

export const BOT_NAMES = ["Vera", "Caio", "Nara", "Léo"] as const;

export const DEFAULT_STYLES: BotStyle[] = ["conservador", "agressivo", "conservador", "agressivo"];

export const STYLE_BLURB: Record<BotStyle, string> = {
  conservador: "Joga só mãos fortes e quase não blefa.",
  agressivo: "Aposta alto e blefa com mais frequência.",
};

export const STREET_NOTE = {
  preflop: "Só as duas cartas fechadas. Os blinds já estão no pote.",
  flop: "Flop: três cartas comunitárias, abertas para todo mundo.",
  turn: "Turn: a quarta carta comunitária.",
  river: "River: a última carta. Em seguida, o showdown.",
} as const;

export const TUTORIAL = [
  {
    title: "Uma mesa só sua",
    body: "Você joga contra bots neste aparelho. As fichas são virtuais: não há dinheiro real, cadastro nem internet.",
  },
  {
    title: "Suas duas cartas",
    body: "No pré-flop cada jogador recebe duas cartas fechadas. Só você vê as suas. As dos bots ficam viradas para baixo até o showdown.",
  },
  {
    title: "As rodadas",
    body: "Depois das apostas vêm o flop (3 cartas), o turn (1) e o river (1), no centro. Quem fizer a melhor mão de 5 cartas entre as 7 leva o pote.",
  },
  {
    title: "O que você pode fazer",
    body: "Passar: não apostar, se ninguém apostou. Pagar: igualar a aposta. Aumentar: subir o valor. Desistir: sair da mão. All-in: empurrar todas as fichas.",
  },
  {
    title: "Dica e porcentagem",
    body: "A dica compara o custo de pagar com o tamanho do pote. A porcentagem é a sua equidade contra mãos aleatórias — não é o que o bot tem na mão.",
  },
] as const;

export interface RankExample {
  name: string;
  detail: string;
  cards: string;
}

export const RANKING: RankExample[] = [
  { name: "Royal flush", detail: "A maior sequência do mesmo naipe.", cards: "Ah Kh Qh Jh Th" },
  { name: "Straight flush", detail: "Cinco cartas seguidas do mesmo naipe.", cards: "9c 8c 7c 6c 5c" },
  { name: "Quadra", detail: "Quatro cartas do mesmo valor.", cards: "As Ad Ah Ac Kd" },
  { name: "Full house", detail: "Uma trinca mais um par.", cards: "Ks Kh Kd 2c 2d" },
  { name: "Flush", detail: "Cinco cartas do mesmo naipe, sem sequência.", cards: "As Js 8s 4s 2s" },
  { name: "Sequência", detail: "Cinco valores seguidos, de naipes mistos.", cards: "Jd Tc 9h 8s 7d" },
  { name: "Trinca", detail: "Três cartas do mesmo valor.", cards: "Qs Qh Qd 7c 2s" },
  { name: "Dois pares", detail: "Dois pares diferentes.", cards: "Ah Ad 8c 8s 3d" },
  { name: "Par", detail: "Duas cartas do mesmo valor.", cards: "9h 9c Ks 4d 2c" },
  { name: "Carta alta", detail: "Nenhuma combinação. Vale a carta maior.", cards: "As Jd 8c 5h 2s" },
];

export const GLOSSARY: { term: string; text: string }[] = [
  { term: "Flop", text: "As três primeiras cartas comunitárias, abertas juntas." },
  { term: "Turn", text: "A quarta carta comunitária." },
  { term: "River", text: "A quinta e última carta comunitária." },
  { term: "Showdown", text: "Quando as cartas são mostradas e a melhor mão leva o pote." },
  { term: "Blind", text: "Aposta obrigatória antes das cartas. O small blind é 10 e o big blind é 20. Eles giram a cada mão." },
  { term: "Botão (D)", text: "Marca quem é o dealer. A posição é a última a falar depois do flop, a mais confortável." },
  { term: "Pagar (call)", text: "Igualar a aposta atual para continuar na mão." },
  { term: "Passar (check)", text: "Não apostar, só quando ninguém apostou antes de você nesta rodada." },
  { term: "Aumentar (raise)", text: "Subir o valor da aposta. O mínimo aqui é o dobro do salto anterior, começando em 20." },
  { term: "Desistir (fold)", text: "Jogar a mão fora. Você perde o que já colocou no pote e não disputa as cartas." },
  { term: "All-in", text: "Apostar todas as fichas que ainda estão com você. Se alguém tiver mais, o excesso vai para um pote lateral." },
  { term: "Pote", text: "A soma de todas as fichas apostadas na mão. É o que o vencedor leva." },
  { term: "Pote lateral", text: "Quando alguém vai de all-in com menos fichas, o que passar desse valor forma outro pote, só entre quem ainda tem fichas." },
  { term: "Pot odds", text: "A conta de se vale pagar. Se custa 20 para disputar um pote que ficará com 80, você precisa ganhar cerca de 25% das vezes." },
  { term: "Equidade", text: "A fatia do pote que a sua mão ganharia, no longo prazo, contra mãos aleatórias. Não é a probabilidade de o bot estar blefando." },
];
