import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const Input = z.object({
  source: z.enum(["live", "demo"]),
  agents: z.array(z.object({ name: z.string().max(80), role: z.string().max(160), status: z.string().max(40), task: z.string().max(300) })).max(30),
  events: z.array(z.object({ time: z.string().max(20), from: z.string().max(80), to: z.string().max(80).optional(), kind: z.string().max(20), message: z.string().max(400) })).max(60),
});

const INSTRUCTIONS = `Você resume a atividade de agentes de IA de um escritório de trade, em português do Brasil.
Regras obrigatórias:
- Apenas descreva o que as mensagens e tarefas dizem. NUNCA recomende comprar, vender, entrar, sair ou dimensionar posições, e nunca sugira executar operações.
- Se a fonte for "demo", comece com "Dados de demonstração —" e não trate nada como real. Se for "live", comece com "Dados do backend —".
- Não invente números, preços ou resultados que não estejam nas mensagens.
- Formato: 1 frase geral, depois até 5 tópicos curtos começando com "• " (quem faz o quê, delegações, acertos/erros relatados). Máximo 120 palavras.`;

export const summarizeOffice = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data }) => {
    const { generateResponse, GatewayError } = await import("@lovable.dev/ai-gateway");
    try {
      const res = await generateResponse({
        model: "openai/gpt-6-astra",
        instructions: INSTRUCTIONS,
        input: `Fonte: ${data.source}\nAgentes:\n${JSON.stringify(data.agents)}\nMensagens recentes:\n${JSON.stringify(data.events)}`,
      });
      const text = (res.output ?? [])
        .flatMap((o) => ("content" in o && Array.isArray(o.content) ? o.content : []))
        .map((c: { type?: string; text?: string }) => (c.type === "output_text" ? c.text ?? "" : ""))
        .join("")
        .trim();
      if (!text) return { summary: null, error: "A IA não retornou um resumo." };
      return { summary: text, error: null };
    } catch (e) {
      if (e instanceof GatewayError) {
        console.error("summarizeOffice", e.code, e.ids);
        const msg = e.code === "payment_required" ? "Sem créditos de IA no momento." : e.code === "rate_limited" ? "Muitos pedidos; tente em instantes." : "Não foi possível gerar o resumo agora.";
        return { summary: null, error: msg };
      }
      throw e;
    }
  });
