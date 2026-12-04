#!/usr/bin/env node
/**
 * Bot de arbitragem — casas licenciadas em Portugal.
 *
 *   node src/index.js            # modo real (precisa de chave de API)
 *   node src/index.js --demo     # corre com dados de demonstração
 *   node src/index.js --demo --enviar   # e envia o alerta para o Telegram
 */
import { carregarConfig } from './config.js';
import { encontrarArbitragens, formatarTelegram } from './arbitrage.js';
import { obterEventos } from './fontes/oddsApi.js';
import { enviarTelegram } from './telegram.js';
import { eventosDemo } from './demo.js';

const args = process.argv.slice(2);
const modoDemo = args.includes('--demo');
const forcarEnvio = args.includes('--enviar');

async function ciclo(cfg) {
  let eventos;
  if (modoDemo) {
    eventos = eventosDemo();
  } else {
    eventos = await obterEventos(cfg);
  }

  const ops = encontrarArbitragens(eventos, cfg);
  const hora = new Date().toLocaleString('pt-PT', { timeZone: 'Europe/Lisbon' });
  console.log(`[${hora}] ${eventos.length} eventos analisados · ${ops.length} arbitragens`);
  for (const op of ops) {
    console.log(`  ${op.lucroPercent.toFixed(2)}%  ${op.evento}  (${op.apostas.map((a) => `${a.resultado}@${a.odd} ${a.casa}`).join(' | ')})`);
  }

  if (ops.length && (cfg.envioAutomatico || forcarEnvio)) {
    try {
      await enviarTelegram(cfg, formatarTelegram(ops));
      console.log('  → alerta enviado para o Telegram');
    } catch (e) {
      // uma falha do Telegram não pode matar o ciclo
      console.log(`  → Telegram falhou: ${e.message}`);
    }
  } else if (ops.length) {
    console.log('  (envio desligado: põe "envioAutomatico": true no config.json ou usa --enviar)');
  }
  return ops;
}

async function main() {
  const cfg = carregarConfig(process.env.CONFIG_PATH);
  console.log(`Modo: ${modoDemo ? 'DEMO' : 'REAL'} · ${modoDemo ? '1 competição (demo)' : (cfg.desportos?.length || 1) + ' competições'} · regiões=${cfg.regions}`);
  console.log(`Casas permitidas: ${cfg.bookmakersPermitidas.length} · margem mínima: ${cfg.minMargemPercent}% · bankroll: ${cfg.bankroll} €`);

  if (args.includes('--uma-vez')) {
    await ciclo(cfg);
    return;
  }
  try {
    await ciclo(cfg);
  } catch (e) {
    console.error('Erro no primeiro ciclo:', e.message);
  }
  const ms = Math.max(60, cfg.intervaloSegundos) * 1000;
  console.log(`A repetir a cada ${ms / 1000}s. Ctrl+C para parar.`);
  setInterval(() => {
    ciclo(cfg).catch((e) => console.error('Erro no ciclo:', e.message));
  }, ms);
}

main().catch((e) => {
  console.error('Falhou:', e.message);
  process.exit(1);
});
