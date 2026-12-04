/**
 * Escolhe a fonte de odds conforme config.fonte:
 *   'theoddsapi' (por omissão) | 'oddspapi'
 */
import * as theOdds from './oddsApi.js';
import * as oddsPapi from './oddsPapi.js';

export async function obterEventos(cfg, opts = {}) {
  if (cfg.fonte === 'oddspapi') return oddsPapi.obterEventos(cfg, opts);
  return theOdds.obterEventos(cfg, opts);
}

export const REFERENCIA = theOdds.REFERENCIA;
export const SLUGS_PT = oddsPapi.SLUGS_PT;
