/**
 * Fonte de odds via OddsPapi (https://oddspapi.io) — API v4.
 *
 * Vantagem sobre a The Odds API: expõe feeds por país, incluindo
 * `betano.pt` (Betano Portugal). Plano grátis: 250 pedidos/mês.
 *
 * Endpoints usados:
 *   GET /v4/fixtures?tournamentId=&from=&to=   -> jogos
 *   GET /v4/odds?fixtureId=&bookmakers=a,b,c   -> odds 1X2 desse jogo
 *
 * A chave vai no parâmetro apiKey.
 */

const BASE = 'https://api.oddspapi.io/v4';

// Casas do OddsPapi que correspondem a casas usadas em Portugal
export const SLUGS_PT = {
  'betano.pt': 'betano',
  'betclic.pt': 'betclic',
  'pinnacle': 'pinnacle',
  'betfair': 'betfair_ex_eu',
  'matchbook': 'matchbook',
  '1xbet': '1xbet',
  'betsson': 'betsson',
  'coolbet': 'coolbet',
  'marathonbet': 'marathonbet',
  'unibet': 'unibet',
  'williamhill': 'williamhill',
  'leovegas': 'leovegas',
  'betway': 'betway',
  '888sport': '888',
  'pokerstars': 'pokerstars',
};

// IDs de mercado do OddsPapi para o resultado final (1X2 / match winner)
const MERCADO_1X2 = new Set(['1', '101', '1x2', 'match-winner', 'full-time-result']);

function nomeDaCasa(slug) {
  return SLUGS_PT[slug] || slug.replace(/\./g, '_');
}

async function pedir(caminho, params, apiKey, fetchImpl = fetch) {
  const url = new URL(`${BASE}/${caminho}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  url.searchParams.set('apiKey', apiKey);

  const r = await fetchImpl(url);
  if (r.status === 404) return null; // sem jogos nessa janela
  if (r.status === 429) {
    const e = new Error('OddsPapi: limite de pedidos (429)');
    e.status = 429;
    throw e;
  }
  if (!r.ok) {
    const t = await r.text().catch(() => '');
    const e = new Error(`OddsPapi respondeu ${r.status}: ${t.slice(0, 200)}`);
    e.status = r.status;
    throw e;
  }
  return r.json();
}

/** Converte a resposta de /odds para o formato interno do bot. */
export function converterOdds(fixture, respostaOdds) {
  const odds = { casa: [], empate: [], fora: [] };
  const books = respostaOdds?.bookmakerOdds || {};

  for (const [slug, livro] of Object.entries(books)) {
    if (!livro?.markets) continue;
    const bookmaker = nomeDaCasa(slug);
    for (const [idMercado, mercado] of Object.entries(livro.markets)) {
      if (!MERCADO_1X2.has(String(idMercado))) continue;
      for (const [idOutcome, outcome] of Object.entries(mercado.outcomes || {})) {
        const preco = Number(outcome.price ?? outcome.odds ?? outcome.decimal);
        if (!Number.isFinite(preco) || preco <= 1) continue;
        const nome = String(outcome.name || outcome.participant || idOutcome).toLowerCase();
        const casa = String(fixture.participant1Name || '').toLowerCase();
        const fora = String(fixture.participant2Name || '').toLowerCase();
        if (nome === casa || nome === '1' || nome === 'home') odds.casa.push({ bookmaker, preco });
        else if (nome === fora || nome === '2' || nome === 'away') odds.fora.push({ bookmaker, preco });
        else odds.empate.push({ bookmaker, preco });
      }
    }
  }

  const semEmpate = /^(basketball|americanfootball|mma|boxing|tennis|baseball|aussierules)/.test(
    String(fixture.sportSlug || fixture.sport || ''),
  );
  if (semEmpate) odds.empate = [];

  return {
    id: String(fixture.fixtureId),
    desporto: fixture.sportSlug || fixture.sport || 'unknown',
    liga: fixture.tournamentName || fixture.tournament || '',
    comecaEm: fixture.startTime,
    casa: fixture.participant1Name,
    fora: fixture.participant2Name,
    doisResultados: semEmpate,
    odds,
  };
}

/**
 * Lê os jogos e as odds de cada torneio configurado.
 * Cada torneio gasta 1 pedido (fixtures) + 1 por jogo (odds).
 */
export async function obterEventos(cfg, { fetchImpl = fetch } = {}) {
  const apiKey = cfg.api.oddsPapiKey;
  if (!apiKey) throw new Error('Falta api.oddsPapiKey no config.json.');

  const torneios = cfg.torneiosPapi?.length ? cfg.torneiosPapi : [];
  const casas = cfg.casasPapi?.length ? cfg.casasPapi : Object.keys(SLUGS_PT);
  const agora = new Date();
  const de = agora.toISOString().slice(0, 10);
  const ate = new Date(agora.getTime() + 3 * 864e5).toISOString().slice(0, 10);

  const eventos = [];
  let pedidos = 0;

  for (const torneio of torneios) {
    const jogos = await pedir('fixtures', { tournamentId: torneio, from: de, to: ate }, apiKey, fetchImpl);
    pedidos++;
    if (!Array.isArray(jogos)) continue;

    for (const fx of jogos) {
      if (fx.statusName && fx.statusName !== 'Pre-Game') continue;
      const resposta = await pedir('odds', { fixtureId: fx.fixtureId, bookmakers: casas.join(',') }, apiKey, fetchImpl);
      pedidos++;
      if (!resposta) continue;
      const evento = converterOdds(fx, resposta);
      if (evento.odds.casa.length || evento.odds.fora.length) eventos.push(evento);
    }
  }

  return Object.assign(eventos, { restantes: null, pedidos });
}
