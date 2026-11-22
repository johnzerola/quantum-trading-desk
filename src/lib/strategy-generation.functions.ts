import { createServerFn } from '@tanstack/react-start';
import { AiStrategySchema } from './strategies';
import { knowledgePrompt } from './trading-knowledge';
import { AnalysisInput } from './analysis.functions';
import { z } from 'zod';

const StrategyGenerationInput = AnalysisInput.extend({
  brief: z.object({
    agentName: z.string().max(60),
    book: z.string().max(120),
    author: z.string().max(120),
    focus: z.string().max(500),
    rule: z.string().max(120),
  }).optional(),
});

const responseFormat = {
  type: 'json_schema', name: 'crypto_virtual_strategy', strict: true,
  schema: {
    type: 'object', additionalProperties: false,
    properties: {
      name: { type: 'string', minLength: 2, maxLength: 60 },
      kind: { type: 'string', enum: ['sma', 'rsi', 'breakout'] },
      side: { type: 'string', enum: ['LONG', 'SHORT'] },
      fast: { type: 'integer', minimum: 2, maximum: 100 }, slow: { type: 'integer', minimum: 3, maximum: 200 },
      rsiPeriod: { type: 'integer', minimum: 2, maximum: 50 }, rsiEntry: { type: 'number', minimum: 1, maximum: 49 }, rsiExit: { type: 'number', minimum: 51, maximum: 99 },
      breakoutEntry: { type: 'integer', minimum: 2, maximum: 200 }, breakoutExit: { type: 'integer', minimum: 2, maximum: 100 },
      notional: { type: 'number', exclusiveMinimum: 0, maximum: 1000000 },
      stopLossPct: { type: 'number', minimum: 0.05, maximum: 10 }, takeProfitPct: { type: 'number', minimum: 0.05, maximum: 20 },
      maxMinutes: { type: 'integer', minimum: 1, maximum: 1440 },
      rationale: { type: 'string', minLength: 1, maxLength: 900 },
      evidence: { type: 'array', items: { type: 'string', maxLength: 300 }, maxItems: 12 },
    },
    required: ['name', 'kind', 'side', 'fast', 'slow', 'rsiPeriod', 'rsiEntry', 'rsiExit', 'breakoutEntry', 'breakoutExit', 'notional', 'stopLossPct', 'takeProfitPct', 'maxMinutes', 'rationale', 'evidence'],
  },
} as const;

const instructions = `Você cria configurações educacionais de estratégias para SALDO VIRTUAL, em português do Brasil.
Use somente o contexto JSON de candles fechados, indicadores, Monte Carlo, validação holdout e notícias fornecido.
Escolha UMA família: sma (fast < slow), rsi (rsiEntry < rsiExit) ou breakout (breakoutExit <= breakoutEntry). Preencha todos os campos mesmo os não usados.
Defina LONG ou SHORT, valor virtual, stop-loss, take-profit e tempo máximo em minutos. Seja conservador e cético; não prometa lucro nem transforme backtest em garantia.
Quando houver brief, use o livro indicado como ponto de partida para aquele agente e adapte seus princípios aos dados, sem copiar parâmetros cegamente nem alegar que o livro garante resultado.
Em rationale e evidence, cite apenas dados e identificadores realmente presentes no contexto ou no brief, sem inventar execuções, fontes, notícias ou resultados. Não envie ordens e não ative automação. Responda apenas no schema.\nBase de conhecimento (princípios de livros clássicos; cite pelo nome do livro quando usar):\n${knowledgePrompt()}`;

export const generateCryptoStrategy = createServerFn({ method: 'POST' })
  .inputValidator((input: unknown) => StrategyGenerationInput.parse(input))
  .handler(async ({ data }) => {
    const { generateResponse, GatewayError } = await import('@lovable.dev/ai-gateway');
    try {
      const response = await generateResponse({ model: 'openai/gpt-6.1-sol', instructions, input: `Crie uma estratégia virtual completa a partir deste contexto.\n${JSON.stringify(data)}`, text: { format: responseFormat } });
      let text = '';
      for (const output of response.output ?? []) {
        if (output.type !== 'message') continue;
        for (const content of output.content) if (content.type === 'output_text') text += content.text;
      }
      if (!text.trim()) return { strategy: null, error: 'A IA não retornou uma estratégia.' };
      const parsed = AiStrategySchema.safeParse(JSON.parse(text));
      if (!parsed.success) return { strategy: null, error: 'A IA retornou parâmetros inválidos; nada foi salvo ou aplicado.' };
      return { strategy: parsed.data, error: null };
    } catch (error) {
      if (error instanceof SyntaxError) return { strategy: null, error: 'A IA retornou JSON inválido; nada foi salvo.' };
      if (error instanceof GatewayError) {
        console.error('generateCryptoStrategy', error.code, error.ids);
        const message = error.code === 'payment_required' ? 'IA indisponível por falta de créditos.' : error.code === 'rate_limited' ? 'Muitas solicitações agora; tente novamente em instantes.' : 'Não foi possível gerar a estratégia.';
        return { strategy: null, error: message };
      }
      throw error;
    }
  });
