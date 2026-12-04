import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const RAIZ = path.resolve(__dirname, '..');

const PADRAO = {
  sport: 'soccer',
  desportos: [
    'soccer_portugal_primeira_liga',
    'soccer_epl',
    'soccer_spain_la_liga',
    'soccer_italy_serie_a',
    'soccer_germany_bundesliga',
    'soccer_france_ligue_one',
    'soccer_uefa_champs_league',
    'soccer_uefa_europa_league',
  ],
  regions: 'eu',
  usarReferencia: true,
  bookmakersPermitidas: [
    'betclic', 'bwin', 'estorilsolcasinos', 'pokerstars', 'casinoportugal',
    'solverde', 'nossaaposta', 'placard', 'luckia', '888', 'betano', 'moosh',
    'versusbet', 'bacanaplay', 'lebull', 'goldenpark', 'yobingo', 'retabet', 'vincino',
  ],
  minMargemPercent: 1.0,
  minBookmakers: 2,
  bankroll: 100,
  maxHorasAntesDoEvento: 48,
  intervaloSegundos: 1800,
  telegram: { token: '', chatId: '' },
  api: { theOddsApiKey: '', oddsApiIoKey: '' },
  envioAutomatico: false,
};

export function carregarConfig(caminho) {
  const ficheiro = caminho || path.join(RAIZ, 'config.json');
  let doDisco = {};
  if (fs.existsSync(ficheiro)) {
    doDisco = JSON.parse(fs.readFileSync(ficheiro, 'utf8'));
  }
  const cfg = {
    ...PADRAO,
    ...doDisco,
    telegram: { ...PADRAO.telegram, ...(doDisco.telegram || {}) },
    api: { ...PADRAO.api, ...(doDisco.api || {}) },
  };

  // variáveis de ambiente ganham sempre ao ficheiro
  if (process.env.TELEGRAM_TOKEN) cfg.telegram.token = process.env.TELEGRAM_TOKEN;
  if (process.env.TELEGRAM_CHAT_ID) cfg.telegram.chatId = process.env.TELEGRAM_CHAT_ID;
  if (process.env.THE_ODDS_API_KEY) cfg.api.theOddsApiKey = process.env.THE_ODDS_API_KEY;
  if (process.env.ODDS_API_IO_KEY) cfg.api.oddsApiIoKey = process.env.ODDS_API_IO_KEY;

  cfg.bookmakersPermitidas = cfg.bookmakersPermitidas.map((b) => b.toLowerCase());
  return cfg;
}
