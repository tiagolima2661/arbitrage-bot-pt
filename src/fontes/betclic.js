/**
 * Fonte de odds: Betclic Portugal (www.betclic.pt).
 *
 * Não há API pública. A página de cada competição vem renderizada no servidor e
 * traz todo o estado num <script id="ng-state" type="application/json">.
 * Lá dentro, a chave `grpc:...` com `response.payload.matches` contém os jogos,
 * e cada jogo traz `market.mainSelections` com as odds de "Resultado
 * (Tempo Regulamentar)" — ou seja, o 1X2.
 *
 * Isto é leitura de páginas públicas, uma por competição e por ciclo.
 */

const BASE = 'https://www.betclic.pt';
const HEADERS = {
  'user-agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
  accept: 'text/html,application/xhtml+xml',
  'accept-language': 'pt-PT,pt;q=0.9',
};

/** Desportos sem empate (só dois resultados). */
const SEM_EMPATE = /^(basquetebol|futebol-americano|tenis|beisebol|hoquei-no-gelo|voleibol|mma|boxe)/i;

export function extrairEstado(html) {
  const m = html.match(/<script id="ng-state" type="application\/json">([\s\S]*?)<\/script>/);
  if (!m) return null;
  return JSON.parse(m[1]);
}

/** Vai buscar o payload com os jogos dentro do ng-state. */
export function extrairPayload(estado) {
  for (const valor of Object.values(estado || {})) {
    if (!valor || typeof valor !== 'object') continue;
    const payload = valor.response?.payload;
    if (payload && Array.isArray(payload.matches)) return payload;
  }
  return null;
}

/** Converte um jogo da Betclic para o formato interno do bot. */
export function converterJogo(jogo) {
  const mercado = jogo.market;
  if (!mercado?.mainSelections?.length) return null;

  const nomes = (jogo.contestants || []).map((c) => c.name);
  const odds = { casa: [], empate: [], fora: [] };
  const casaLower = String(nomes[0] || '').toLowerCase();
  const foraLower = String(nomes[1] || '').toLowerCase();

  for (const sel of mercado.mainSelections) {
    const preco = Number(sel.odds);
    if (!Number.isFinite(preco) || preco <= 1 || sel.status === 0) continue;
    const nome = String(sel.name || '').toLowerCase();
    const entrada = { bookmaker: 'betclic', preco };
    if (nome === casaLower || nome === '1') odds.casa.push(entrada);
    else if (nome === foraLower || nome === '2') odds.fora.push(entrada);
    else if (/empate|draw|x/.test(nome)) odds.empate.push(entrada);
  }
  if (!odds.casa.length || !odds.fora.length) return null;

  const desporto = jogo.competition?.sport?.name || jogo.sport?.name || '';
  const semEmpate = SEM_EMPATE.test(desporto) || odds.empate.length === 0;

  return {
    id: String(jogo.matchId),
    desporto: desporto || 'desconhecido',
    liga: jogo.competition?.name || '',
    comecaEm: jogo.matchDateUtc,
    casa: nomes[0],
    fora: nomes[1],
    doisResultados: semEmpate,
    odds: semEmpate ? { casa: odds.casa, fora: odds.fora } : odds,
  };
}

/**
 * Lê as competições indicadas em cfg.competicaoBetclic (slugs da URL) e devolve
 * os eventos. Cada competição é 1 pedido HTTP.
 */
export async function obterEventos(cfg, { fetchImpl = fetch } = {}) {
  const competições = cfg.competicaoBetclic?.length
    ? cfg.competicaoBetclic
    : ['futebol/liga-portuguesa-s1'];

  const eventos = [];
  const erros = [];
  let bloqueado = 0;

  for (const slug of competições) {
    try {
      const r = await fetchImpl(`${BASE}/${slug}`, { headers: HEADERS });
      if (!r.ok) {
        if (r.status === 403 || r.status === 429) bloqueado++;
        erros.push(`${slug}: HTTP ${r.status}`);
        continue;
      }
      const estado = extrairEstado(await r.text());
      const payload = extrairPayload(estado);
      if (!payload) {
        erros.push(`${slug}: sem dados de jogos na página`);
        continue;
      }
      for (const jogo of payload.matches) {
        if (jogo.isLive) continue;
        const ev = converterJogo(jogo);
        if (ev) eventos.push(ev);
      }
    } catch (e) {
      erros.push(`${slug}: ${e.message}`);
    }
  }

  // a página devolve uma lista global de destaques, igual para todos os
  // percursos; remove-se o que já veio de outra competição
  const vistos = new Set();
  const unicos = eventos.filter((e) => (vistos.has(e.id) ? false : vistos.add(e.id)));

  if (erros.length) console.warn('[betclic]', erros.join(' | '));
  if (bloqueado) {
    throw new Error(
      `A Betclic está a bloquear os pedidos automáticos (${bloqueado} de ${competições.length}). ` +
        'Costuma ser temporário. Usa a fonte OddsPapi, ou espera e tenta mais tarde.',
    );
  }
  if (!unicos.length && erros.length) throw new Error(`Betclic: ${erros[0]}`);
  return unicos;
}
