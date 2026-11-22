import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { AiAnalysisSchema } from './analysis';

export const AnalysisInput = z.object({
  symbol: z.string().regex(/^[A-Z0-9]{5,20}$/),
  interval: z.enum(['1m', '15m', '1h', '4h', '1d']),
  generatedAt: z.string().max(40),
  price: z.number().positive().finite(),
  indicators: z.object({
    rsi14: z.number().min(0).max(100),
    sma5: z.number().positive().finite(),
    sma20: z.number().positive().finite(),
    atrPct: z.number().min(0).max(1000),
    volumeChangePct: z.number().finite().nullable(),
  }),
  monteCarlo: z.object({
    paths: z.number().int().min(1000).max(10000),
    horizon: z.number().int().min(1).max(96),
    probUp: z.number().min(0).max(1),
    var95: z.number().min(0).max(1),
    p5: z.number().positive().finite(),
    p50: z.number().positive().finite(),
    p95: z.number().positive().finite(),
  }),
  strategies: z.array(z.object({
    id: z.string().max(60),
    label: z.string().max(100),
    validation: z.enum(['holdout', 'insufficient']),
    paperEligible: z.boolean(),
    trainingReturnPct: z.number().finite(),
    testReturnPct: z.number().finite(),
    testDrawdownPct: z.number().min(0).max(100),
    testTrades: z.number().int().min(0).max(10000),
  })).length(3),
  news: z.array(z.object({
    title: z.string().max(300),
    link: z.string().max(1000),
    source: z.string().max(100),
    date: z.string().max(100),
    summary: z.string().max(500),
    coins: z.array(z.string().max(20)).max(20),
    assetMatch: z.boolean(),
  })).max(6),
  position: z.object({
    side: z.enum(['LONG', 'SHORT']),
    entry: z.number().positive().finite(),
    pnlPct: z.number().finite(),
  }).nullable(),
});

const responseFormat = {
  type: 'json_schema',
  name: 'crypto_paper_signal',
  strict: true,
  schema: {
    type: 'object',
    additionalProperties: false,
    properties: {
      entry: { type: 'string', enum: ['LONG', 'SHORT', 'WAIT'] },
      exit: { type: 'string', enum: ['CLOSE', 'HOLD', 'WAIT'] },
      stopLossPct: { type: 'number', minimum: 0.05, maximum: 10 },
      takeProfitPct: { type: 'number', minimum: 0.05, maximum: 20 },
      confidence: { type: 'number', minimum: 0, maximum: 1 },
      summary: { type: 'string', minLength: 1, maxLength: 900 },
      invalidation: { type: 'string', minLength: 1, maxLength: 400 },
      riskNotes: { type: 'array', items: { type: 'string', maxLength: 300 }, maxItems: 5 },
      evidence: { type: 'array', items: { type: 'string', maxLength: 300 }, maxItems: 12 },
    },
    required: ['entry', 'exit', 'stopLossPct', 'takeProfitPct', 'confidence', 'summary', 'invalidation', 'riskNotes', 'evidence'],
  },
} as const;

const instructions = `Você é uma IA de análise educacional de criptomoedas para SALDO VIRTUAL, em português do Brasil.
Use somente o contexto JSON fornecido: indicadores de candles fechados, Monte Carlo, testes holdout e manchetes recuperadas (RAG).
Gere um sinal de entrada LONG, SHORT ou WAIT e um sinal de saída CLOSE, HOLD ou WAIT. Se não houver posição no contexto, exit deve ser WAIT.
Seja cético: evidências fracas, conflitantes, ausência de notícias ou validação insuficiente favorecem WAIT. Não prometa lucro nem use conhecimento externo como se fosse atual.
Stop-loss e take-profit são parâmetros percentuais conservadores para uma simulação, não recomendação financeira. Confidence varia de 0 a 1 e não pode representar certeza.
Em evidence, cite apenas identificadores presentes no contexto (MC, RSI, ATR, SMA, IDs de estratégias ou fontes/horários das manchetes), em no máximo 12 itens; riskNotes tem no máximo 5. Não invente URLs, notícias, resultados ou execuções.
Não envie ordens e não afirme ter operado. Responda apenas no schema solicitado.`;

export const analyzeCrypto = createServerFn({ method: 'POST' })
  .inputValidator((input: unknown) => AnalysisInput.parse(input))
  .handler(async ({ data }) => {
    const { generateResponse, GatewayError } = await import('@lovable.dev/ai-gateway');
    try {
      const response = await generateResponse({
        model: 'openai/gpt-6.1-sol',
        instructions,
        input: `Analise este contexto e retorne JSON no schema. Toda operação é exclusivamente simulada.\n${JSON.stringify(data)}`,
        text: { format: responseFormat },
      });
      let text = '';
      for (const output of response.output ?? []) {
        if (output.type !== 'message') continue;
        for (const content of output.content) if (content.type === 'output_text') text += content.text;
      }
      if (!text.trim()) return { analysis: null, error: 'A IA não retornou uma análise.' };
      const parsed = AiAnalysisSchema.safeParse(JSON.parse(text));
      if (!parsed.success) return { analysis: null, error: 'A IA retornou um formato inválido; nenhum sinal foi aplicado.' };
      if (!data.position && parsed.data.exit !== 'WAIT') return { analysis: null, error: 'Sinal de saída sem posição foi descartado.' };
      return { analysis: parsed.data, error: null };
    } catch (error) {
      if (error instanceof SyntaxError) return { analysis: null, error: 'A IA retornou JSON inválido; nenhum sinal foi aplicado.' };
      if (error instanceof GatewayError) {
        console.error('analyzeCrypto', error.code, error.ids);
        const message = error.code === 'payment_required' ? 'IA indisponível por falta de créditos.' : error.code === 'rate_limited' ? 'Muitas análises agora; tente novamente em instantes.' : 'Não foi possível concluir a análise de IA.';
        return { analysis: null, error: message };
      }
      throw error;
    }
  });
