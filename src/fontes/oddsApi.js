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
  williamhill: 'williamhill',
  pinnacle: 'pinnacle',
  betfair: 'betfair',
  onexbet: '1xbet',
  '1xbet': '1xbet',
  betsson: 'betsson',
  leovegas: 'leovegas',
  marathonbet: 'marathonbet',
  betway: 'betway',
};

function mapear(chave) {
  const k = String(chave || '').toLowerCase();
  return MAPA[k] || k;
}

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
      else odds.empate.push({ bookmaker, preco });
    }
  }
  return {
    id: ev.id,
    desporto: ev.sport_key,
    liga: ev.sport_title,
    comecaEm: ev.commence_time,
    casa: ev.home_team,
    fora: ev.away_team,
    odds,
  };
}

export async function obterEventos(cfg, { fetchImpl = fetch } = {}) {
  if (!cfg.api.theOddsApiKey) {
    throw new Error('Falta api.theOddsApiKey (The Odds API) no config.json ou na variável THE_ODDS_API_KEY.');
  }
  const url = new URL(`${BASE}/sports/${encodeURIComponent(cfg.sport)}/odds`);
  url.searchParams.set('apiKey', cfg.api.theOddsApiKey);
  url.searchParams.set('regions', cfg.regions);
  url.searchParams.set('markets', 'h2h');
  url.searchParams.set('oddsFormat', 'decimal');
  url.searchParams.set('dateFormat', 'iso');

  const r = await fetchImpl(url);
  if (!r.ok) {
    const texto = await r.text().catch(() => '');
    throw new Error(`The Odds API respondeu ${r.status}: ${texto.slice(0, 200)}`);
  }
  const dados = await r.json();
  return dados.map(converterEvento);
}
