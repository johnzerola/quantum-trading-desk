import { describe, expect, it } from 'vitest';
import { AiAnalysisSchema, closedCandles, retrieveNews } from '@/lib/analysis';

describe('contexto fundamentado da análise', () => {
  it('remove candle ainda aberto', () => {
    const now = Date.UTC(2026, 0, 1, 0, 2, 0);
    expect(closedCandles([
      { time: now / 1000 - 120, open: 1, high: 1, low: 1, close: 1, volume: 1 },
      { time: now / 1000 - 60, open: 1, high: 1, low: 1, close: 1, volume: 1 },
      { time: now / 1000, open: 1, high: 1, low: 1, close: 1, volume: 1 },
    ], '1m', now)).toHaveLength(2);
  });

  it('prioriza notícias reais do ativo e preserva os links', () => {
    const items = [
      { title: 'Mercado global', link: 'https://example.com/global', source: 'Fonte A', date: '2026-01-02', summary: '', coins: [] },
      { title: 'Bitcoin ETF', link: 'https://example.com/btc', source: 'Fonte B', date: '2026-01-01', summary: '', coins: ['BTC'] },
    ];
    const selected = retrieveNews(items, 'BTCUSDT');
    expect(selected[0]?.assetMatch).toBe(true);
    expect(selected[0]?.link).toBe('https://example.com/btc');
  });

  it('descarta limites de risco fora do contrato da IA', () => {
    const base = { entry: 'WAIT', exit: 'WAIT', stopLossPct: 1, takeProfitPct: 2, confidence: 0.3, summary: 'Aguardar.', invalidation: 'Sem direção.', riskNotes: [], evidence: [] };
    expect(AiAnalysisSchema.safeParse(base).success).toBe(true);
    expect(AiAnalysisSchema.safeParse({ ...base, stopLossPct: 50 }).success).toBe(false);
    expect(AiAnalysisSchema.safeParse({ ...base, entry: 'BUY' }).success).toBe(false);
    expect(AiAnalysisSchema.safeParse({ ...base, evidence: Array.from({ length: 9 }, (_, i) => `Evidência ${i + 1}`) }).success).toBe(true);
    expect(AiAnalysisSchema.safeParse({ ...base, evidence: Array.from({ length: 13 }, (_, i) => `Evidência ${i + 1}`) }).success).toBe(false);
  });
});
