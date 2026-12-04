/**
 * Dados de demonstração: odds 1X2 de casas licenciadas em PT.
 * São números inventados para testar o motor — não são odds reais.
 */
export function eventosDemo() {
  const em = (horas) => new Date(Date.now() + horas * 3600 * 1000).toISOString();
  return [
    {
      id: 'demo-1',
      desporto: 'soccer',
      liga: 'Primeira Liga',
      comecaEm: em(20),
      casa: 'Benfica',
      fora: 'Sporting',
      odds: {
        casa: [{ bookmaker: 'betclic', preco: 2.60 }, { bookmaker: 'bwin', preco: 2.45 }],
        empate: [{ bookmaker: 'betano', preco: 3.55 }, { bookmaker: 'placard', preco: 3.30 }],
        fora: [{ bookmaker: 'solverde', preco: 3.10 }, { bookmaker: 'betclic', preco: 2.95 }],
      },
    },
    {
      id: 'demo-2',
      desporto: 'soccer',
      liga: 'Premier League',
      comecaEm: em(30),
      casa: 'Arsenal',
      fora: 'Chelsea',
      odds: {
        casa: [{ bookmaker: 'bwin', preco: 1.90 }, { bookmaker: 'betclic', preco: 1.85 }],
        empate: [{ bookmaker: 'estorilsolcasinos', preco: 3.60 }, { bookmaker: 'placard', preco: 3.50 }],
        fora: [{ bookmaker: 'betano', preco: 4.20 }, { bookmaker: 'bwin', preco: 4.00 }],
      },
    },
    {
      id: 'demo-3',
      desporto: 'soccer',
      liga: 'La Liga',
      comecaEm: em(48),
      casa: 'Real Madrid',
      fora: 'Sevilha',
      odds: {
        casa: [{ bookmaker: 'betclic', preco: 1.45 }, { bookmaker: 'bwin', preco: 1.42 }],
        empate: [{ bookmaker: 'betano', preco: 4.60 }, { bookmaker: 'solverde', preco: 4.40 }],
        fora: [{ bookmaker: 'placard', preco: 7.50 }, { bookmaker: 'betclic', preco: 7.00 }],
      },
    },
    {
      id: 'demo-4',
      desporto: 'soccer',
      liga: 'Serie A',
      comecaEm: em(72),
      casa: 'Inter',
      fora: 'Milan',
      odds: {
        // fora da janela de 48h -> deve ser ignorado
        casa: [{ bookmaker: 'betclic', preco: 2.20 }],
        empate: [{ bookmaker: 'betano', preco: 3.40 }],
        fora: [{ bookmaker: 'bwin', preco: 3.30 }],
      },
    },
  ];
}
