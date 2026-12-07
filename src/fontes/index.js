/**
 * Escolhe a fonte de odds conforme config.fonte:
 *   'betclic'    -> leitura das páginas públicas da Betclic Portugal (grátis, sem chave)
 *   'oddspapi'   -> API OddsPapi (inclui Betano PT)
 *   'theoddsapi' -> API The Odds API (por omissão, antiga)
 */
import * as theOdds from './oddsApi.js';
import * as oddsPapi from './oddsPapi.js';
import * as betclic from './betclic.js';

export async function obterEventos(cfg, opts = {}) {
  if (cfg.fonte === 'betclic') return betclic.obterEventos(cfg, opts);
  if (cfg.fonte === 'oddspapi') return oddsPapi.obterEventos(cfg, opts);
  return theOdds.obterEventos(cfg, opts);
}

export const REFERENCIA = theOdds.REFERENCIA;
export const SLUGS_PT = oddsPapi.SLUGS_PT;
