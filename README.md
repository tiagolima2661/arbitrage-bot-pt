# Bot de arbitragem — casas licenciadas em Portugal

Bot em Node.js que cruza odds 1X2 de casas licenciadas pelo **SRIJ** e avisa
(no Telegram) quando há **arbitragem**: uma combinação de odds em que a soma dos
inversos é menor que 1, ou seja, lucro garantido qualquer que seja o resultado.

> ⚠️ Ferramenta educativa. Arbitragem depende de odds desatualizadas, limites de
> conta e regras de cada casa. Não é dinheiro fácil e não substitui verificação manual.
> Joga com responsabilidade — Linha SOS Jogador: 1414.

## O que está feito

- `src/arbitrage.js` — motor: encontra a melhor odd por resultado **só entre casas
  permitidas**, calcula margem, lucro % e divide o bankroll de forma a receber o
  mesmo em qualquer resultado.
- `src/fontes/oddsApi.js` — leitura de odds da [The Odds API](https://the-odds-api.com)
  (`/v4/sports/{sport}/odds`, mercados `h2h`, formato decimal).
- `src/telegram.js` — envio do alerta formatado para o Telegram.
- `src/index.js` — ciclo: corre, lista oportunidades e (se ativado) envia; repete a cada `intervaloSegundos`.
- `src/demo.js` / `src/simulate.js` — dados inventados para testar sem chaves.
- `test/arbitrage.test.js` — testes do motor (`npm test`).

## Painel web local (com detalhes visuais)

```bash
node src/servidor.js --demo     # abre em http://localhost:8787
node src/servidor.js            # modo real
```

O painel mostra, a cada 5 s: estado do ciclo, eventos analisados, oportunidades ativas
(com odds, casa e stake por resultado), retorno garantido e histórico dos últimos alertas.
Porta configurável com `PORT=9000 node src/servidor.js`.

## Arrancar

```bash
cd arbitrage-bot
cp config.example.json config.json     # preenche as chaves
node src/index.js --demo --uma-vez     # testar sem chaves
npm test                               # testes
node src/index.js                      # modo real, em ciclo
```

Chaves também por variável de ambiente: `THE_ODDS_API_KEY`, `TELEGRAM_TOKEN`, `TELEGRAM_CHAT_ID`.

### Telegram

1. No Telegram, falar com **@BotFather** → `/newbot` → receber o token.
2. Falar com o teu bot (enviar-lhe "oi") e abrir
   `https://api.telegram.org/bot<TOKEN>/getUpdates` para ver o `chat.id`.
3. Pôr os dois em `config.json` e `"envioAutomatico": true`.

## Casas licenciadas (lista do SRIJ, consultada em dez/2026)

Só apostas desportivas à cota estão listadas:

| Marca | Site | Licença(s) desportivas |
|---|---|---|
| Betclic | betclic.pt | 001 |
| Bwin | bwin.pt | 002 |
| ESC Online | estorilsolcasinos.pt | 008 |
| Casino Portugal | casinoportugal.pt | 007 |
| Casino Solverde | solverde.pt | 024 |
| Placard.pt | placard.pt | 013 |
| Betano | betano.pt | 018 |
| LeBull | lebull.pt | 027 |
| GoldenPark | goldenpark.pt | 029 |
| Retabet | retabet.pt | 033 |

Temporariamente suspensas (pedido do operador): **Nossa Aposta** (012), **Luckia** (014), **Moosh** (019/020).
Sem licença de apostas desportivas à cota: PokerStars, 888, VS Versus Bet, Bacanaplay, YOBINGO, Vincino (só casino/bingo).

Fonte: https://www.srij.turismodeportugal.pt/pt/jogos-e-apostas-online/entidades-licenciadas

## Fonte de odds real e o que ela cobre

A API expõe, na região `eu`, estas casas mapeadas para Portugal:
**Betclic** (chave `betclic_fr` — mesma empresa, BEM Operations) e **888** (`sport888`, sem licença de apostas à cota, por isso fora da lista).

As restantes casas PT (Bwin, Betano, Solverde, Placard, ESC Online...) **não estão na API**.
Por isso há dois tipos de alerta:

| Modo | O que significa |
|---|---|
| `pt` | arbitragem só com odds de casas licenciadas em PT — é raro e pode não existir |
| `referencia` 🎯 | arbitragem de mercado: melhores odds de qualquer casa coberta pela API (Pinnacle, Coolbet, 1xBet, Marathonbet, Matchbook...). É real no mercado, mas tens de encontrar a mesma odd numa casa PT antes de apostar |

Liga/desliga o segundo com `usarReferencia` no `config.json`.

### Quota — esgotada a 04/12/2026

O plano grátis (500 pedidos) ficou a zero. Cada ciclo custa 1 pedido por competição.
Com 11 competições a cada 30 min são ~16 mil pedidos/mês — muito acima dos 500.

Opções: reduzir a lista de competições, subir o intervalo, passar a um plano pago
da The Odds API (20K pedidos = 30 USD/mês) ou usar outra fonte.

### Limite de sanidade

Odds acima de `oddMaximaSanidade` (5.0 por omissão) não entram nas contas: odds absurdas
(5.0 contra 5.0) são quase sempre erros da fonte, não arbitragem real.

### Quota

Cada competição em `desportos` gasta 1 pedido por ciclo. Com o plano grátis (500/mês)
e 8 competições a cada 30 min são ~11,5 mil pedidos/mês — **não cabe**. Para caber:
baixa a lista a 1–2 competições, ou sobe o intervalo. O valor usado aparece em
`x-requests-remaining` na resposta da API.

## Value bets (em vez de arbitragem)

O motor agora procura **apostas de valor**, não arbitragem:
1. calcula a probabilidade "real" de cada resultado a partir das casas de
   referência (Pinnacle, Betfair, Matchbook), sem margem;
2. se não houver duas casas de referência, usa a mediana das probabilidades
   de todas as casas do evento;
3. compara com a melhor odd disponível e calcula `EV% = odd x prob_real - 1`;
4. sugere stake por **Kelly fracionado** (1/4 de Kelly, máximo 5% da banca).

Ajustes em `config.json`: `valueMinEVPercent` (2), `valueMaxEVPercent` (40,
corta odds quase certamente erradas) e `kellyFracao` (0.25).

Value bet **não** é lucro garantido: é lucro esperado positivo a longo prazo.

## Fontes de odds

| Fonte (`config.fonte`) | Chave? | Casas | Nota |
|---|---|---|---|
| `betclic` | não | Betclic PT | lê a página pública da Betclic; **bloqueia pedidos automáticos** com frequência (403) |
| `oddspapi` | sim (grátis, 250/mês) | Betano PT, Betfair, Matchbook, Pinnacle... | a mais fiável |
| `theoddsapi` | sim (500/mês) | Betclic, 888 | quota esgotada |

## Duas fontes de odds (config.fonte)

| Fonte | Casas PT | Plano grátis | Nota |
|---|---|---|---|
| `theoddsapi` | Betclic, 888 | 500 pedidos/mês | **esgotado** a 04/12/2026 |
| `oddspapi` | **Betano PT**, Betclic, Pinnacle, Betfair, Matchbook, 1xBet... | 250 pedidos/mês | melhor cobertura PT |

Para mudar: em `config.json`, `"fonte": "oddspapi"` e preencher `api.oddsPapiKey`
(chave grátis em https://oddspapi.io/us/sign-up). Lista de casas em `casasPapi`
e torneios em `torneiosPapi` (IDs do OddsPapi).

Cada torneio gasta 1 pedido (lista de jogos) + 1 por jogo (odds), por isso com
250 pedidos/mês a cobertura é pequena: escolhe 1-2 torneios e um intervalo maior.

## Casas permitidas

`config.json` -> `bookmakersPermitidas` define exatamente que casas entram nas contas.
Regra: só casas onde consegues abrir conta e apostar de Portugal.

- **Licenciadas SRIJ** (lista completa do SRIJ): Betclic, Bwin, ESC Online, Casino Portugal,
  Solverde, Placard, Betano, LeBull, GoldenPark, Retabet, Nossa Aposta, Luckia, Moosh,
  VS Versus Bet, Bacanaplay, YOBINGO, Vincino, PokerStars, 888.
- **Internacionais que aceitam PT** (fora do SRIJ): Pinnacle, 1xBet, Betfair, Betsson,
  Coolbet, Marathonbet, Unibet, William Hill, LeoVegas, Matchbook, Betway.
- **Excluídas**: casas que a API expõe mas que não estão acessíveis em Portugal
  (ex.: `betclic_fr`, `winamax_fr`, `pmu_fr`, `unibet_nl`, `unibet_se`, `leovegas_se`,
  `codere_it`, `tipico_de`, `winamax_de`, `nordicbet`, `gtbets`, `mybookieag`).

Com `somenteCasasReais: true` o motor descarta qualquer casa fora da lista.

## Limites importantes (ler antes de confiar)

1. **A fonte de odds não é oficial das casas.** A The Odds API agrega casas
   europeias; não garante que a odd venha do domínio `.pt` licenciado. Confirma
   sempre a odd no site da casa antes de apostar.
2. **Nenhuma API pública fiavel expõe as odds `.pt`.** O caminho alternativo é
   scraping de cada casa (frágil, muda de layout, e os termos de uso de várias
   casas proíbem-no) — não está incluído.
3. **A arbitragem em Portugal é magra.** Com 10 casas e o imposto de 8% sobre o
   valor apostado nas apostas desportivas à cota, oportunidades de 1–2% duram
   segundos e são limitadas por "stake limits" e pelo próprio operador.
4. **Casas fecham contas** que fazem arbitragem sistemática — é permitido pelas
   condições deles.

## Próximos passos possíveis

- Acrescentar `odds-api.io` (lista Betclic, Betano e Placard na categoria PT).
- Alertas também para *value betting* (odd acima da odd justa).
- Guardar histórico em SQLite e evitar repetir o mesmo alerta.
- Correr 24/7 num servidor em vez do teu PC.
