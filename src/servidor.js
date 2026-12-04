import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import http from 'node:http';
import { carregarConfig } from './config.js';
import { encontrarArbitragens, formatarTelegram } from './arbitrage.js';
import { obterEventos } from './fontes/oddsApi.js';
import { eventosDemo } from './demo.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(__dirname, '..');

const cfg = carregarConfig(process.env.CONFIG_PATH);
const args = process.argv.slice(2);
const modoDemo = args.includes('--demo');
const PORTA = Number(process.env.PORT || 8787);

const estado = {
  modo: modoDemo ? 'DEMO' : 'REAL',
  iniciado: new Date().toISOString(),
  ultimoCiclo: null,
  erro: null,
  eventos: [],
  oportunidades: [],
  historico: [],
  ciclos: 0,
  proximoEm: null,
};

async function ciclo() {
  try {
    const eventos = modoDemo ? eventosDemo() : await obterEventos(cfg);
    const ops = encontrarArbitragens(eventos, cfg);
    const agora = new Date().toISOString();

    // novos alertas entram no histórico (evita duplicados por evento+odds)
    for (const op of ops) {
      const chave = `${op.evento}|${op.apostas.map((a) => a.odd).join(',')}`;
      if (!estado.historico.some((h) => h.chave === chave)) {
        estado.historico.unshift({ chave, ...op, vistoEm: agora });
      }
    }
    estado.historico = estado.historico.slice(0, 50);

    estado.eventos = eventos.map((e) => ({
      evento: `${e.casa} vs ${e.fora}`,
      liga: e.liga,
      comecaEm: e.comecaEm,
      casas: e.odds.casa?.length || 0,
    }));
    estado.oportunidades = ops;
    estado.ultimoCiclo = agora;
    estado.erro = null;
    estado.ciclos++;
  } catch (e) {
    estado.erro = e.message;
    estado.ultimoCiclo = new Date().toISOString();
  }
  estado.proximoEm = new Date(Date.now() + cfg.intervaloSegundos * 1000).toISOString();
}

const html = fs.readFileSync(path.join(__dirname, 'painel.html'), 'utf8');

const servidor = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/estado') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({
      ...estado,
      config: {
        minMargemPercent: cfg.minMargemPercent,
        bankroll: cfg.bankroll,
        intervaloSegundos: cfg.intervaloSegundos,
        casas: cfg.bookmakersPermitidas.length,
        desporto: cfg.sport,
      },
      telegram: formatarTelegram(estado.oportunidades),
    }));
    return;
  }
  if (url.pathname === '/' || url.pathname === '/index.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
    return;
  }
  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Não encontrado');
});

servidor.listen(PORTA, () => {
  console.log(`Painel em http://localhost:${PORTA}  (modo ${estado.modo})`);
  ciclo();
  setInterval(ciclo, Math.max(60, cfg.intervaloSegundos) * 1000);
});
