/**
 * RAG local: corpus de treinamento (livros + cripto) e lições das operações virtuais,
 * recuperado por BM25. Puro e sem rede; o motor 24h persiste as lições no seu volume.
 */
import type { Operation } from './agents';
import { netPnlOf } from './trading';
import { TRADING_KNOWLEDGE } from './trading-knowledge';

export interface KnowledgeDoc { id: string; title: string; text: string; source: 'livro' | 'cripto' | 'lição' | 'usuário'; tags: string[]; at?: number | undefined }

export const CRYPTO_KNOWLEDGE: KnowledgeDoc[] = [
  { id: 'c-btc-halving', title: 'Halving do Bitcoin', text: 'A emissão de BTC cai pela metade a cada ~4 anos; historicamente ciclos de alta seguiram, mas amostra é pequena e não garante repetição.', source: 'cripto', tags: ['btc', 'ciclo', 'swing'] },
  { id: 'c-funding', title: 'Funding de perpétuos', text: 'Funding muito positivo indica alavancagem comprada excessiva; risco de liquidações em cascata e reversão de curto prazo.', source: 'cripto', tags: ['derivativos', 'reversão', 'risco'] },
  { id: 'c-24-7', title: 'Mercado 24/7', text: 'Cripto não fecha; liquidez cai em fins de semana e madrugada, ampliando slippage e falsos rompimentos.', source: 'cripto', tags: ['liquidez', 'slippage', 'day trade'] },
  { id: 'c-volatility', title: 'Volatilidade e stop', text: 'Dimensionar stop pela volatilidade (ATR) evita stops curtos demais em ativos voláteis como altcoins.', source: 'cripto', tags: ['risco', 'stop', 'volatilidade'] },
  { id: 'c-correlation', title: 'Correlação com o BTC', text: 'ETH e BNB costumam seguir o BTC; diversificar entre eles reduz pouco o risco em quedas fortes.', source: 'cripto', tags: ['eth', 'bnb', 'btc', 'diversificação'] },
  { id: 'c-news', title: 'Notícias e regulação', text: 'Anúncios regulatórios, hacks e aprovações de ETF geram saltos de preço; evitar novas entradas no minuto da notícia.', source: 'cripto', tags: ['notícias', 'risco', 'evento'] },
  { id: 'c-stablecoin', title: 'Fluxo de stablecoins', text: 'Aumento de oferta de stablecoins em exchanges sugere capital disponível para compra; é indicador lento.', source: 'cripto', tags: ['fluxo', 'swing'] },
  { id: 'c-daytrade', title: 'Day trade em candles de 1 minuto', text: 'No 1m, taxas e slippage pesam muito: meta precisa superar o custo de ida e volta com folga.', source: 'cripto', tags: ['day trade', 'custos', 'meta'] },
  { id: 'c-swing', title: 'Swing trade em candles diários', text: 'No diário, tendências por médias móveis duram semanas; stops maiores e menos operações.', source: 'cripto', tags: ['swing', 'tendência', 'médias'] },
  { id: 'c-drawdown', title: 'Drawdown e recuperação', text: 'Perder 50% exige ganhar 100% para voltar; limitar perda diária protege a curva de capital.', source: 'cripto', tags: ['risco', 'drawdown'] },
];

export const BOOK_DOCS: KnowledgeDoc[] = TRADING_KNOWLEDGE.map(e => ({ id: `b-${e.id}`, title: `${e.book} — ${e.author}`, text: `${e.idea} Regra: ${e.rule}.`, source: 'livro', tags: e.tags }));

/** Converts closed virtual operations into lessons ("treinamentos") the agents can retrieve. */
export function lessonsFrom(ops: Operation[], limit = 300): KnowledgeDoc[] {
  return ops.filter(o => o.simulated && o.status === 'closed').slice(0, limit).map(o => {
    const pnl = netPnlOf(o) ?? 0;
    const win = pnl > 0;
    return { id: `l-${o.id}`, at: o.closedAt, source: 'lição' as const, title: `${win ? 'Acerto' : 'Erro'} · ${o.strategyName ?? o.strategyId ?? 'manual'} · ${o.symbol}`,
      text: `Agente ${o.agentId} ${o.side} em ${o.symbol} com ${o.strategyName ?? 'estratégia manual'}: ${win ? 'ganhou' : 'perdeu'} ${Math.abs(pnl).toFixed(2)} USDT. Saída: ${o.exitReason ?? 'manual'}.`,
      tags: [o.agentId, o.symbol.toLowerCase(), win ? 'acerto' : 'erro', o.strategyId ?? 'manual'] };
  });
}

const tokens = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(t => t.length > 1);

/** BM25 retrieval over title, text and tags. Empty query returns newest/first docs. */
export function searchKnowledge(docs: KnowledgeDoc[], query: string, k = 8): Array<KnowledgeDoc & { score: number }> {
  const q = tokens(query);
  if (!q.length) return docs.slice(0, k).map(d => ({ ...d, score: 0 }));
  const toks = docs.map(d => tokens(`${d.title} ${d.text} ${d.tags.join(' ')}`));
  const avg = toks.reduce((s, t) => s + t.length, 0) / Math.max(1, toks.length);
  const df = new Map<string, number>();
  for (const t of toks) for (const w of new Set(t)) df.set(w, (df.get(w) ?? 0) + 1);
  const N = docs.length;
  return docs.map((d, i) => {
    const t = toks[i]!;
    let score = 0;
    for (const w of q) {
      const f = t.filter(x => x === w).length;
      if (!f) continue;
      const idf = Math.log(1 + (N - (df.get(w) ?? 0) + 0.5) / ((df.get(w) ?? 0) + 0.5));
      score += idf * (f * 2.2) / (f + 1.2 * (0.25 + 0.75 * t.length / avg));
    }
    return { ...d, score };
  }).filter(d => d.score > 0).sort((a, b) => b.score - a.score).slice(0, k);
}

export const BASE_CORPUS: KnowledgeDoc[] = [...BOOK_DOCS, ...CRYPTO_KNOWLEDGE];
