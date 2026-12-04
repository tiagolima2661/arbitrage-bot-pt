import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcularMargem, calcularStakes, encontrarArbitragens } from '../src/arbitrage.js';

const cfg = {
  bookmakersPermitidas: ['betclic', 'bwin', 'betano'],
  minMargemPercent: 1,
  minBookmakers: 2,
  bankroll: 100,
  maxHorasAntesDoEvento: 48,
};

const evento = (odds, horas = 10) => ({
  casa: 'A', fora: 'B', liga: 'L',
  comecaEm: new Date(Date.now() + horas * 3600e3).toISOString(),
  odds,
});

test('margem: arbitragem conhecida', () => {
  const m = calcularMargem([2.6, 3.55, 3.1]);
  assert.ok(m < 1);
  assert.ok(Math.abs(m - 0.98887) < 1e-4);
});

test('stakes devolvem o mesmo em todos os resultados', () => {
  const odds = [2.6, 3.55, 3.1];
  const { stakes, retorno, lucro } = calcularStakes(odds, 100);
  for (let i = 0; i < odds.length; i++) {
    assert.ok(Math.abs(stakes[i] * odds[i] - retorno) < 0.01);
  }
  assert.ok(lucro > 0);
  assert.ok(Math.abs(stakes.reduce((a, b) => a + b, 0) - 100) < 0.01);
});

test('encontra oportunidade e ignora casas fora da lista', () => {
  const ev = evento({
    casa: [{ bookmaker: 'betclic', preco: 2.6 }],
    empate: [{ bookmaker: 'betano', preco: 3.55 }],
    fora: [{ bookmaker: 'bwin', preco: 3.1 }],
  });
  const ops = encontrarArbitragens([ev], cfg);
  assert.equal(ops.length, 1);
  assert.equal(ops[0].modo, 'pt');
  assert.equal(ops[0].apostas[0].casa, 'betclic');
});

test('modo referencia usa a melhor odd de qualquer casa', () => {
  const ev = evento({
    casa: [{ bookmaker: 'matchbook', preco: 4.5 }],
    empate: [{ bookmaker: '1xbet', preco: 3.65 }],
    fora: [{ bookmaker: '1xbet', preco: 2.08 }],
  });
  const sem = encontrarArbitragens([ev], cfg);
  assert.equal(sem.length, 0); // fora da lista PT
  const com = encontrarArbitragens([ev], { ...cfg, usarReferencia: true });
  assert.equal(com.length, 1);
  assert.equal(com[0].modo, 'referencia');
  assert.equal(com[0].apostas[0].casa, 'matchbook');
});

test('desportos sem empate usam só dois resultados', () => {
  const ev = { ...evento({
    casa: [{ bookmaker: 'betclic', preco: 2.05 }],
    empate: [],
    fora: [{ bookmaker: 'betano', preco: 2.05 }],
  }), doisResultados: true };
  const ops = encontrarArbitragens([ev], cfg);
  assert.equal(ops.length, 1);
  assert.equal(ops[0].apostas.length, 2);
});

test('sem arbitragem quando a margem é >= 1', () => {
  const ev = evento({
    casa: [{ bookmaker: 'betclic', preco: 1.9 }],
    empate: [{ bookmaker: 'betano', preco: 3.3 }],
    fora: [{ bookmaker: 'bwin', preco: 3.8 }],
  });
  assert.equal(encontrarArbitragens([ev], cfg).length, 0);
});

test('ignora eventos fora da janela de horas', () => {
  const ev = evento({
    casa: [{ bookmaker: 'betclic', preco: 2.6 }],
    empate: [{ bookmaker: 'betano', preco: 3.55 }],
    fora: [{ bookmaker: 'bwin', preco: 3.1 }],
  }, 100);
  assert.equal(encontrarArbitragens([ev], cfg).length, 0);
});

test('respeita o mínimo de casas distintas', () => {
  const ev = evento({
    casa: [{ bookmaker: 'betclic', preco: 2.6 }],
    empate: [{ bookmaker: 'betclic', preco: 3.55 }],
    fora: [{ bookmaker: 'betclic', preco: 3.1 }],
  });
  const ops = encontrarArbitragens([ev], { ...cfg, minBookmakers: 2 });
  assert.equal(ops.length, 0);
});
