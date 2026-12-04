import { REFERENCIA } from './fontes/oddsApi.js';

/**
 * Motor de arbitragem.
 *
 * Recebe eventos no formato interno:
 * {
 *   id, desporto, liga, comecaEm (ISO string), casa, fora,
 *   odds: { casa: [{ bookmaker, preco }], empate: [...], fora: [...] }
 * }
 *
 * e devolve as oportunidades em que a soma dos inversos das melhores odds
 * é menor que 1 (lucro garantido se apostar o valor certo em cada resultado).
 */

/** Soma dos inversos das melhores odds por resultado. <1 = arbitragem. */
export function calcularMargem(melhoresOdds) {
  return melhoresOdds.reduce((acc, o) => acc + 1 / o, 0);
}

/** Distribui o bankroll de forma a receber o mesmo em qualquer resultado. */
export function calcularStakes(melhoresOdds, bankroll) {
  const margem = calcularMargem(melhoresOdds);
  const stakes = melhoresOdds.map((o) => (bankroll / (o * margem)));
  const retorno = stakes[0] * melhoresOdds[0];
  return { stakes, retorno, lucro: retorno - bankroll };
}

function melhorOdd(lista, oddMax = Infinity) {
  return (lista || [])
    .filter((x) => Number.isFinite(x.preco) && x.preco > 1 && x.preco <= oddMax)
    .reduce((best, x) => (best && best.preco >= x.preco ? best : x), null);
}


/**
 * @param {Array} eventos eventos no formato interno
 * @param {object} cfg configuração carregada
 * @param {number} agora timestamp (para testes)
 */
export function encontrarArbitragens(eventos, cfg, agora = Date.now()) {
  const permitidas = new Set(cfg.bookmakersPermitidas.map((b) => b.toLowerCase()));
  const resultados = [];

  for (const ev of eventos) {
    // o filtro de janela é por evento: o horário vem do evento, não da odd.
    // Só corta o futuro distante — jogos já a decorrer continuam a ser analisados.
    if (ev.comecaEm && Date.parse(ev.comecaEm) > agora + cfg.maxHorasAntesDoEvento * 3600 * 1000) continue;

    const chaves = ev.doisResultados ? ['casa', 'fora'] : ['casa', 'empate', 'fora'];
    // Estratégia de mercado (sempre a melhor odd de QUALQUER casa):
    //  - se todas as pernas vierem de casas licenciadas em PT -> modo 'pt'
    //  - senão -> modo 'referencia' (é preciso replicar a odd na casa PT)
    const melhores = {};
    let valido = true;
    for (const k of chaves) {
      const m = melhorOdd(ev.odds[k] || [], cfg.oddMaximaSanidade ?? Infinity);
      if (!m) { valido = false; break; }
      melhores[k] = m;
    }
    if (!valido) continue;

    const casasPT = chaves.every((k) => permitidas.has(String(melhores[k].bookmaker).toLowerCase()));
    const modo = casasPT ? 'pt' : 'referencia';
    if (modo === 'referencia' && !cfg.usarReferencia) continue;

    const melhoresOdds = chaves.map((k) => melhores[k].preco);
    const margem = calcularMargem(melhoresOdds);
    if (margem >= 1) continue;

    const lucroPercent = (1 / margem - 1) * 100;
    if (lucroPercent < cfg.minMargemPercent) continue;

    const casasDistintas = new Set(chaves.map((k) => melhores[k].bookmaker.toLowerCase())).size;
    if (casasDistintas < (cfg.minBookmakers || 2)) continue;

    const { stakes, retorno, lucro } = calcularStakes(melhoresOdds, cfg.bankroll);

    resultados.push({
      evento: `${ev.casa} vs ${ev.fora}`,
      liga: ev.liga,
      comecaEm: ev.comecaEm,
      modo,
      margem: Number(margem.toFixed(5)),
      lucroPercent: Number(lucroPercent.toFixed(2)),
      apostaTotal: cfg.bankroll,
      retornoGarantido: Number(retorno.toFixed(2)),
      lucroGarantido: Number(lucro.toFixed(2)),
      apostas: chaves.map((k, i) => ({
        resultado: k === 'casa' ? ev.casa : k === 'empate' ? 'Empate' : ev.fora,
        casa: melhores[k].bookmaker,
        odd: melhores[k].preco,
        stake: Number(stakes[i].toFixed(2)),
      })),
      desporto: ev.desporto,
    });
  }

  return resultados.sort((a, b) => b.lucroPercent - a.lucroPercent);
}

/** Formata as oportunidades como mensagem de Telegram (HTML). */
export function formatarTelegram(ops) {
  if (!ops.length) return '🔍 Sem arbitragens acima do limite neste momento.';
  const blocos = ops.map((op) => {
    const linhas = op.apostas.map(
      (a) => `  • ${a.resultado} — ${a.odd.toFixed(2)} @ <b>${a.casa}</b> → <b>${a.stake.toFixed(2)} €</b>`,
    );
    return [
      `⚡ <b>${op.lucroPercent.toFixed(2)}%</b> — ${op.evento}${op.modo === 'referencia' ? ' 🎯' : ''}`,
      `  ${op.liga || ''}${op.comecaEm ? ` · ${new Date(op.comecaEm).toLocaleString('pt-PT', { timeZone: 'Europe/Lisbon' })}` : ''}`,
      ...linhas,
      `  Total: ${op.apostaTotal.toFixed(2)} € → retorno garantido ${op.retornoGarantido.toFixed(2)} €`,
      ...(op.modo === 'referencia'
        ? ['  🎯 Odds de referência (Pinnacle) — confirma se a casa PT tem a mesma odd antes de apostar.']
        : []),
    ].join('\n');
  });
  return `📊 <b>Arbitragem — casas licenciadas em PT</b>\n\n${blocos.join('\n\n')}`;
}
