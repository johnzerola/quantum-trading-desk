/**
 * Base de conhecimento (RAG local) com ideias públicas de livros clássicos de trading.
 * Resumos próprios e curtos — não reproduzem texto dos livros. Usado no prompt da IA e nos playbooks.
 */
export interface KnowledgeEntry { id: string; book: string; author: string; idea: string; rule: string; tags: string[] }

export const TRADING_KNOWLEDGE: KnowledgeEntry[] = [
  { id: 'turtle', book: 'Way of the Turtle', author: 'Curtis Faith', idea: 'Seguir rompimentos de canal com saída por canal menor e stop fixo por volatilidade.', rule: 'breakout 20/10', tags: ['tendência', 'rompimento'] },
  { id: 'murphy', book: 'Technical Analysis of the Financial Markets', author: 'John J. Murphy', idea: 'Cruzamento de médias confirma tendência; operar a favor da média lenta.', rule: 'sma 10/30', tags: ['tendência', 'médias'] },
  { id: 'connors', book: 'Short Term Trading Strategies That Work', author: 'Larry Connors & Cesar Alvarez', idea: 'RSI curto em sobrevenda tende a reverter à média; saídas rápidas.', rule: 'rsi 2 · 10/70', tags: ['reversão', 'curto prazo'] },
  { id: 'chan', book: 'Algorithmic Trading', author: 'Ernest P. Chan', idea: 'Reversão à média precisa ser validada fora da amostra e com custos.', rule: 'rsi 14 · 30/55', tags: ['reversão', 'validação'] },
  { id: 'elder', book: 'Trading for a Living', author: 'Alexander Elder', idea: 'Triplo filtro: tendência maior + pullback; risco por operação limitado (regra dos 2%).', rule: 'sma 5/20 com stop curto', tags: ['risco', 'tendência'] },
  { id: 'carver', book: 'Systematic Trading', author: 'Robert Carver', idea: 'Regras simples, diversificadas e dimensionadas por volatilidade vencem otimização excessiva.', rule: 'parâmetros robustos, poucos', tags: ['robustez', 'sizing'] },
  { id: 'schwager', book: 'Market Wizards', author: 'Jack D. Schwager', idea: 'Cortar perdas cedo e deixar ganhos correrem; meta maior que o stop.', rule: 'take-profit ≥ 1,5× stop', tags: ['risco', 'psicologia'] },
  { id: 'prado', book: 'Advances in Financial Machine Learning', author: 'Marcos López de Prado', idea: 'Backtests múltiplos geram falsos positivos; trocar estratégia só com amostra suficiente.', rule: 'mínimo de operações antes de julgar', tags: ['validação', 'overfitting'] },
];

export function knowledgeFor(tags: string[]): KnowledgeEntry[] {
  return TRADING_KNOWLEDGE.filter(entry => entry.tags.some(tag => tags.includes(tag)));
}

export function knowledgePrompt(): string {
  return TRADING_KNOWLEDGE.map(e => `- ${e.book} (${e.author}): ${e.idea} Regra: ${e.rule}.`).join('\n');
}
