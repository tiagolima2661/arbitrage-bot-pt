#!/usr/bin/env node
/**
 * Testa a ligação ao Telegram enviando uma mensagem de teste.
 *   node src/teste-telegram.js
 */
import { carregarConfig } from './config.js';
import { enviarTelegram } from './telegram.js';

const cfg = carregarConfig(process.env.CONFIG_PATH);

if (!cfg.telegram.token || !cfg.telegram.chatId) {
  console.error('Falta telegram.token e telegram.chatId no config.json.');
  process.exit(1);
}

try {
  await enviarTelegram(cfg, '✅ <b>Bot de arbitragem ligado.</b> A partir de agora recebes aqui os alertas.');
  console.log('Mensagem de teste enviada com sucesso.');
} catch (e) {
  console.error('Falhou:', e.message);
  process.exit(1);
}
