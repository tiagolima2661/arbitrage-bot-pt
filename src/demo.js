/** Eventos de demonstração (odds inventadas) para ver o painel sem chave de API. */
export function eventosDemo() {
  const daqui = (h) => new Date(Date.now() + h * 3600 * 1000).toISOString();
  const sharp = (preco) => ({ bookmaker: 'pinnacle', preco });
  return [
    {
      id: 'demo-1', desporto: 'soccer_portugal_primeira_liga', liga: 'Primeira Liga',
      comecaEm: daqui(6), casa: 'Benfica', fora: 'Sporting', doisResultados: false,
      odds: {
        casa: [sharp(2.55), { bookmaker: 'betano', preco: 2.85 }, { bookmaker: 'betclic', preco: 2.7 }],
        empate: [sharp(3.35), { bookmaker: 'betano', preco: 3.2 }, { bookmaker: 'betclic', preco: 3.1 }],
        fora: [sharp(2.95), { bookmaker: 'betclic', preco: 3.0 }, { bookmaker: 'betano', preco: 2.9 }],
      },
    },
    {
      id: 'demo-2', desporto: 'soccer_epl', liga: 'Premier League',
      comecaEm: daqui(20), casa: 'Arsenal', fora: 'Chelsea', doisResultados: false,
      odds: {
        casa: [sharp(1.85), { bookmaker: 'betano', preco: 1.95 }, { bookmaker: 'unibet', preco: 1.9 }],
        empate: [sharp(3.9), { bookmaker: 'betclic', preco: 3.75 }, { bookmaker: 'betano', preco: 3.8 }],
        fora: [sharp(4.4), { bookmaker: 'betclic', preco: 4.2 }, { bookmaker: 'unibet', preco: 4.1 }],
      },
    },
    {
      id: 'demo-3', desporto: 'basketball_nba', liga: 'NBA',
      comecaEm: daqui(12), casa: 'Boston Celtics', fora: 'Miami Heat', doisResultados: true,
      odds: {
        casa: [sharp(1.55), { bookmaker: 'betclic', preco: 1.66 }, { bookmaker: 'betano', preco: 1.6 }],
        fora: [sharp(2.55), { bookmaker: 'betclic', preco: 2.45 }, { bookmaker: 'betano', preco: 2.5 }],
      },
    },
    {
      id: 'demo-4', desporto: 'soccer_spain_la_liga', liga: 'La Liga',
      comecaEm: daqui(30), casa: 'Real Madrid', fora: 'Sevilla', doisResultados: false,
      odds: {
        casa: [sharp(1.45), { bookmaker: 'betano', preco: 1.5 }, { bookmaker: 'betclic', preco: 1.47 }],
        empate: [sharp(4.6), { bookmaker: 'betclic', preco: 4.4 }, { bookmaker: 'betano', preco: 4.5 }],
        fora: [sharp(7.2), { bookmaker: 'betclic', preco: 6.8 }, { bookmaker: 'betano', preco: 7.0 }],
      },
    },
  ];
}
