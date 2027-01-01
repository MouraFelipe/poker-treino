import { legalOptions, potTotal } from "./engine";
import type { TableState } from "./types";

export interface Hint {
  action: "fold" | "check" | "call" | "raise";
  title: string;
  body: string;
}

function pct(value: number): string {
  return `${Math.round(value)}%`;
}

/**
 * Plain-language suggestion. `equity` is 0–100 against random hands,
 * the same number shown on the table — not a read on the bots.
 */
export function suggestHint(state: TableState, equity: number): Hint {
  if (state.phase !== "betting" || state.toAct == null) {
    return {
      action: "check",
      title: "Espere a sua vez",
      body: "A dica aparece quando for você a agir. Ela compara a sua equidade com o custo de pagar.",
    };
  }
  const seat = state.seats[state.toAct]!;
  if (!seat.human) {
    return {
      action: "check",
      title: "Vez do bot",
      body: "A dica é para a sua decisão. Espere a ação voltar para você.",
    };
  }

  const options = legalOptions(state, state.toAct);
  const pot = potTotal(state);
  const equityText = pct(equity);

  if (options.toCall <= 0) {
    if (equity >= 62 && options.minRaiseTo != null) {
      return {
        action: "raise",
        title: "Apostar",
        body: `Ninguém apostou nesta rodada, então passar é de graça. Mesmo assim a mão está forte contra mãos aleatórias (${equityText}). Uma aposta cobra fichas de quem está atrás.`,
      };
    }
    return {
      action: "check",
      title: "Passar",
      body: `Passar não custa fichas: você vê a próxima carta de graça. A equidade contra mãos aleatórias é ${equityText}, ainda sem motivo claro para construir o pote.`,
    };
  }

  const required = (options.toCall / (pot + options.toCall)) * 100;
  const price = `Pagar ${options.call} fichas disputa um pote que ficará com ${pot + options.call}. Isso pede cerca de ${pct(required)} de equidade. A sua, contra mãos aleatórias, é ${equityText}.`;

  if (equity >= required + 14 && equity >= 55 && options.minRaiseTo != null) {
    return {
      action: "raise",
      title: "Aumentar",
      body: `${price} A folga é grande o bastante para aumentar e fazer os bots pagarem mais quando você está à frente.`,
    };
  }
  if (equity + 1 >= required) {
    return {
      action: "call",
      title: options.call >= seat.stack ? "Pagar all-in" : "Pagar",
      body: `${price} A conta fecha: a mão ganha com frequência parecida ou maior do que o preço do call. Pagar é a jogada simples.`,
    };
  }
  return {
    action: "fold",
    title: "Desistir",
    body: `${price} O call está caro demais para esta mão. Desistir guarda as fichas que ainda estão com você.`,
  };
}
