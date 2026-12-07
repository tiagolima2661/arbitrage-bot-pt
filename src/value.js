/**
 * Motor de value bets (apostas de valor).
 *
 * Ideia: uma casa oferece uma odd MAIOR do que a probabilidade real justifica.
 * Não dá lucro garantido como a arbitragem — dá lucro esperado positivo (EV+)
 * ao longo de muitas apostas.
 *
 * Como se estima a probabilidade real sem modelo próprio:
 *   1. "consenso sharp": a média das probabilidades implícitas das casas de
 *      referência (Pinnacle, Betfair, Matchbook), sem margem.
 *   2. Compara-se com a melhor odd disponível em qualquer casa permitida.
 *   3. EV% = odd_ofertada × prob_real − 1.
 */

import { REFERENCIA } from './fontes/index.js';

/** Remove a margem de uma lista de odds (normalização proporcional). */
export function semMargem(odds) {
  const inv = odds.map((o) => 1 / o);
  const soma = inv.reduce((a, b) => a + b, 0);
  return inv.map((x) => x / soma);
}

/** Probabilidade "real" a partir das casas sharp; null se não houver sharp. */
export function probabilidadeSharp(evento, chaves) {
  // Casas de referência (sharp): a média sem margem delas é a melhor estimativa
  // da probabilidade real. Só conta se forem pelo menos duas — uma só casa
  // consigo própria dá sempre "valor zero", porque é ela que define a linha.
  const sharp = chaves.map((k) => {
    const lista = (evento.odds[k] || []).filter(
      (o) => REFERENCIA.has(String(o.bookmaker).toLowerCase()) && Number.isFinite(o.preco) && o.preco > 1,
    );
    return lista.length ? Math.max(...lista.map((o) => o.preco)) : null;
  });
  const sharpDistintas = new Set(
    (evento.odds[chaves[0]] || [])
      .map((o) => String(o.bookmaker).toLowerCase())
      .filter((b) => REFERENCIA.has(b)),
  ).size;

  if (!sharp.some((o) => o === null) && sharpDistintas >= 2) {
    return { probs: semMargem(sharp), fonte: 'sharp' };
  }

  // Sem linha sharp: cada casa é uma opinião. Tira-se a margem de cada uma e
  // faz-se a mediana das probabilidades — uma odd fora da curva (ou errada)
  // deixa de definir sozinha a referência.
  const porCasa = {};
  for (const k of chaves) {
    for (const o of evento.odds[k] || []) {
      if (!Number.isFinite(o.preco) || o.preco <= 1) continue;
      const casa = String(o.bookmaker).toLowerCase();
      (porCasa[casa] ||= {})[k] = o.preco;
    }
  }
  const linhas = Object.values(porCasa).filter((l) => chaves.every((k) => l[k]));
  if (linhas.length < 2) return null;

  const semMargens = linhas.map((l) => semMargem(chaves.map((k) => l[k])));
  const probs = chaves.map((_, i) => {
    const vals = semMargens.map((p) => p[i]).sort((a, b) => a - b);
    const meio = Math.floor(vals.length / 2);
    return vals.length % 2 ? vals[meio] : (vals[meio - 1] + vals[meio]) / 2;
  });
  const soma = probs.reduce((a, b) => a + b, 0);
  return { probs: probs.map((p) => p / soma), fonte: 'mercado' };
}

/**
 * @param {Array} eventos eventos no formato interno
 * @param {object} cfg configuração
 * @param {number} agora timestamp
 * @returns {Array} value bets ordenadas por EV
 */
export function encontrarValueBets(eventos, cfg, agora = Date.now()) {
  const permitidas = new Set(cfg.bookmakersPermitidas.map((b) => b.toLowerCase()));
  const minEV = cfg.valueMinEVPercent ?? 2;
  const maxEV = cfg.valueMaxEVPercent ?? 40; // acima disto é quase sempre odd errada
  const resultados = [];

  for (const ev of eventos) {
    if (ev.comecaEm && Date.parse(ev.comecaEm) > agora + cfg.maxHorasAntesDoEvento * 3600 * 1000) continue;

    const chaves = ev.doisResultados ? ['casa', 'fora'] : ['casa', 'empate', 'fora'];
    const ref = probabilidadeSharp(ev, chaves);
    if (!ref) continue;
    const probs = ref.probs;

    chaves.forEach((k, i) => {
      const prob = probs[i];
      const candidatas = (ev.odds[k] || []).filter(
        (o) =>
          Number.isFinite(o.preco) &&
          o.preco > 1 &&
          o.preco <= (cfg.oddMaximaSanidade ?? Infinity) &&
          permitidas.has(String(o.bookmaker).toLowerCase()),
      );
      if (!candidatas.length) return;
      const melhor = candidatas.reduce((b, x) => (b && b.preco >= x.preco ? b : x), null);

      const evPercent = (melhor.preco * prob - 1) * 100;
      if (evPercent < minEV || evPercent > maxEV) return;

      const nome = k === 'casa' ? ev.casa : k === 'empate' ? 'Empate' : ev.fora;
      const oddJusta = 1 / prob;
      // Kelly fracionado: 1/4 de Kelly, limitado a 5% da banca
      const kelly = (melhor.preco * prob - 1) / (melhor.preco - 1);
      const stakePct = Math.max(0, Math.min(kelly * (cfg.kellyFracao ?? 0.25), 0.05));
      const stake = stakePct * cfg.bankroll;

      resultados.push({
        evento: `${ev.casa} vs ${ev.fora}`,
        liga: ev.liga,
        comecaEm: ev.comecaEm,
        desporto: ev.desporto,
        selecao: nome,
        casa: melhor.bookmaker,
        odd: melhor.preco,
        oddJusta: Number(oddJusta.toFixed(2)),
        probReal: Number((prob * 100).toFixed(1)),
        probCasa: Number(((1 / melhor.preco) * 100).toFixed(1)),
        evPercent: Number(evPercent.toFixed(2)),
        referencia: ref.fonte,
        stake: Number(stake.toFixed(2)),
        stakePct: Number((stakePct * 100).toFixed(2)),
        retornoPotencial: Number((stake * melhor.preco).toFixed(2)),
        lucroEsperado: Number((stake * evPercent / 100).toFixed(2)),
      });
    });
  }

  return resultados.sort((a, b) => b.evPercent - a.evPercent);
}

/** Mensagem de Telegram para as value bets. */
export function formatarTelegramValue(ops) {
  if (!ops.length) return '🔍 Sem value bets acima do limite neste momento.';
  const blocos = ops.slice(0, 10).map((op) => {
    const quando = op.comecaEm
      ? new Date(op.comecaEm).toLocaleString('pt-PT', { timeZone: 'Europe/Lisbon' })
      : '';
    return [
      `📈 <b>+${op.evPercent.toFixed(2)}% EV</b> — ${op.selecao}`,
      `  ${op.evento}${op.liga ? ` · ${op.liga}` : ''}${quando ? ` · ${quando}` : ''}`,
      `  Odd <b>${op.odd.toFixed(2)}</b> @ ${op.casa} · justa ${op.oddJusta.toFixed(2)}`,
      `  Prob. real ${op.probReal.toFixed(1)}% vs casa ${op.probCasa.toFixed(1)}%`,
      `  Stake ${op.stake.toFixed(2)} € (${op.stakePct.toFixed(2)}% da banca)`,
    ].join('\n');
  });
  return `📊 <b>Value bets — casas acessíveis em PT</b>\n\n${blocos.join('\n\n')}`;
}
