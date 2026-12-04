#!/usr/bin/env node
/**
 * Corre o bot em ciclo, em background, gravando o log em logs/bot.log
 *
 *   node src/watch.js            # inicia
 *   node src/watch.js --demo     # em modo demo (dados inventados)
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ } from './config.js';

const logs = path.join(RAIZ, 'logs');
fs.mkdirSync(logs, { recursive: true });
const logPath = path.join(logs, 'bot.log');
const out = fs.createWriteStream(logPath, { flags: 'a' });

const args = ['src/index.js', ...process.argv.slice(2)];
const filho = spawn(process.execPath, args, {
  cwd: RAIZ,
  env: process.env,
  stdio: ['ignore', 'pipe', 'pipe'],
  detached: false,
});

const escrever = (dados) => {
  const texto = dados.toString();
  out.write(texto);
  process.stdout.write(texto);
};
filho.stdout.on('data', escrever);
filho.stderr.on('data', escrever);

const pidFile = path.join(logs, 'bot.pid');
fs.writeFileSync(pidFile, String(filho.pid));
console.log(`Bot a correr (pid ${filho.pid}). Log: ${logPath}`);

const parar = () => {
  try { fs.unlinkSync(pidFile); } catch {}
  filho.kill();
  process.exit(0);
};
process.on('SIGINT', parar);
process.on('SIGTERM', parar);
filho.on('exit', (code) => {
  console.log(`Bot terminou (código ${code}).`);
  try { fs.unlinkSync(pidFile); } catch {}
  process.exit(code ?? 0);
});
