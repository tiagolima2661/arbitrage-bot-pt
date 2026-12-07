/**
 * Fonte de odds via The Odds API (https://the-odds-api.com).
 *
 * ATENÇÃO: esta API expõe odds de casas a nível europeu, mas NÃO garante que
 * o preço venha do site .pt licenciado pelo SRIJ. Cada bookmaker é mapeado
 * para o nome usado no config, e o bot só considera os que estão na lista de
 * casas licenciadas. Antes de apostar, confirma sempre a odd no site .pt.
 *
 * Também suporta odds-api.io (basta preencher api.oddsApiIoKey), que lista
 * explicitamente Betclic, Betano e Placard na categoria portuguesa.
 */

const BASE = 'https://api.the-odds-api.com/v4';

// nomes que a API devolve -> chave usada em config.bookmakersPermitidas
const MAPA = {
  betclic: 'betclic',
  betclic_pt: 'betclic',
  bwin: 'bwin',
  bwin_pt: 'bwin',
  betano: 'betano',
  betano_pt: 'betano',
  '888sport': '888',
  '888': '888',
  unibet: 'unibet',
  unibet_fr: 'unibet',
  unibet_nl: 'unibet',
  unibet_se: 'unibet',
  williamhill: 'williamhill',
  pinnacle: 'pinnacle',
  betfair: 'betfair',
  onexbet: '1xbet',
  '1xbet': '1xbet',
  betsson: 'betsson',
  leovegas: 'leovegas',
  leovegas_se: 'leovegas',
  marathonbet: 'marathonbet',
  betway: 'betway',
  // a API expõe a Betclic pela marca francesa (mesma empresa BEM Operations)
  betclic_fr: 'betclic',
  // 'sport888' é a 888; fica de fora da lista PT (sem licença de apostas à cota)
};

function mapear(chave) {
  const k = String(chave || '').toLowerCase();
  return MAPA[k] || k;
}

/**
 * Livros que a API expõe mas que NÃO são casas licenciadas em PT.
 * Servem para detetar arbitragem contra uma casa de referência (Pinnacle),
 * nunca para apostar — o utilizador aposta na casa PT com a mesma odd.
 */
export const REFERENCIA = new Set(['pinnacle', 'betfair_ex_eu', 'matchbook', 'smarkets', 'betdex', 'betclic']);

/** Converte um evento da The Odds API para o formato interno (1X2). */
export function converterEvento(ev) {
  const odds = { casa: [], empate: [], fora: [] };
  for (const bm of ev.bookmakers || []) {
    const h2h = (bm.markets || []).find((m) => m.key === 'h2h');
    if (!h2h) continue;
    for (const out of h2h.outcomes || []) {
      const bookmaker = mapear(bm.key);
      const preco = Number(out.price);
      if (!Number.isFinite(preco)) continue;
      if (out.name === ev.home_team) odds.casa.push({ bookmaker, preco });
      else if (out.name === ev.away_team) odds.fora.push({ bookmaker, preco });
      else if (out.name === 'Draw' || /^draw$/i.test(out.name)) odds.empate.push({ bookmaker, preco });
    }
  }
  // desportos sem empate (NBA, NFL, MMA, boxe...) só têm dois resultados.
  // O hóquei tem empate no tempo regulamentar, por isso não entra nesta lista.
  const semEmpate = /^(basketball|americanfootball|mma|boxing|tennis|baseball|aussierules)/.test(ev.sport_key || '');
  if (semEmpate) odds.empate = [];
  const doisResultados = semEmpate;
  return {
    id: ev.id,
    desporto: ev.sport_key,
    liga: ev.sport_title,
    comecaEm: ev.commence_time,
    casa: ev.home_team,
    fora: ev.away_team,
    doisResultados,
    odds,
  };
}

async function pedirOdds(cfg, desporto, fetchImpl) {
  const url = new URL(`${BASE}/sports/${encodeURIComponent(desporto)}/odds`);
  url.searchParams.set('apiKey', cfg.api.theOddsApiKey);
  url.searchParams.set('regions', cfg.regions);
  url.searchParams.set('markets', 'h2h');
  url.searchParams.set('oddsFormat', 'decimal');
  url.searchParams.set('dateFormat', 'iso');

  const r = await fetchImpl(url);
  if (!r.ok) {
    const texto = await r.text().catch(() => '');
    const erro = new Error(`The Odds API respondeu ${r.status}: ${texto.slice(0, 200)}`);
    erro.status = r.status;
    throw erro;
  }
  const restantes = r.headers?.get?.('x-requests-remaining');
  return { dados: await r.json(), restantes: restantes != null ? Number(restantes) : null };
}

/**
 * Lê as odds dos desportos configurados (cfg.desportos) e devolve todos os
 * eventos no formato interno. Cada desporto gasta 1 pedido da quota.
 * Uma liga sem eventos não é erro (a API responde 404 nesse caso).
 */
export async function obterEventos(cfg, { fetchImpl = fetch } = {}) {
  if (!cfg.api.theOddsApiKey) {
    throw new Error('Falta api.theOddsApiKey (The Odds API) no config.json ou na variável THE_ODDS_API_KEY.');
  }
  const desportos = cfg.desportos?.length ? cfg.desportos : [cfg.sport];
  const eventos = [];
  const erros = [];
  let restantes = null;

  for (const desporto of desportos) {
    try {
      const { dados, restantes: r } = await pedirOdds(cfg, desporto, fetchImpl);
      if (r != null) restantes = r;
      eventos.push(...dados.map(converterEvento));
    } catch (e) {
      if (e.status === 404) continue; // liga sem jogos agora
      erros.push(`${desporto}: ${e.message}`);
      if (e.status === 401 || e.status === 429) break; // chave inválida ou quota esgotada
    }
  }

  if (!eventos.length && erros.length) throw new Error(erros.join(' | '));
  if (erros.length) console.warn('Avisos da API:', erros.join(' | '));
  return Object.assign(eventos, { restantes });
}
