#!/usr/bin/env node
/** Demonstração offline: mostra o que o bot encontraria, sem chaves de API. */
import { carregarConfig } from './config.js';
import { encontrarArbitragens, formatarTelegram } from './arbitrage.js';
import { eventosDemo } from './demo.js';

const cfg = carregarConfig(process.env.CONFIG_PATH);
cfg.envioAutomatico = false;

const eventos = eventosDemo();
const ops = encontrarArbitragens(eventos, cfg);

console.log(`Eventos de demonstração: ${eventos.length}`);
console.log(`Arbitragens encontradas: ${ops.length}\n`);
console.log(formatarTelegram(ops).replace(/<\/?b>/g, ''));
