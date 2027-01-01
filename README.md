# Feltro

Treino de Texas Hold'em no navegador. Você joga contra 1 a 4 bots, no mesmo aparelho, com fichas virtuais. Não tem sala online, login, dinheiro real nem backend.

Jogo publicado: [mourafelipe.github.io/poker-treino](https://mourafelipe.github.io/poker-treino/)

## Jogar no computador

```bash
npm install
npm run dev
```

O app abre em [http://localhost:5173/poker-treino/](http://localhost:5173/poker-treino/).

No celular, abra o site publicado e use “Adicionar à tela inicial”. Depois de instalado, a mesa abre sem internet.

## Testes

```bash
npm test
```

Vitest cobre avaliação de mãos (da carta alta ao royal flush), apostas e potes laterais. A lógica fica em `src/poker`, separada da interface em `src/poker/ui`.

## Nesta versão

- Hold'em completo: blinds, pré-flop, flop, turn, river e showdown
- Passar, pagar, aumentar, desistir e all-in
- Fichas iniciais de 1.000 e blinds de 10/20
- Potes laterais quando alguém vai de all-in
- Bots conservador e agressivo
- Tutorial na primeira partida
- Equidade por simulação, contra mãos aleatórias (dá para desligar)
- Dica com pot odds
- Guia de mãos e glossário
- Estatísticas no aparelho, com exportar e importar

## Fora desta versão

- Multiplayer online
- Torneios
- Contas de usuário
- Histórico detalhado de mãos
