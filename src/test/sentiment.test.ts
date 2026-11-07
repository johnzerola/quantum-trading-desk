import { describe, expect, it } from "vitest";
import { scoreSentiment } from "@/lib/sentiment";

const s = (t: string) => scoreSentiment(t).sentiment;

describe("sentiment regressions", () => {
  it("'perde selo de compra' is negative", () => expect(s("Ação perde selo de compra do BTG")).toBe("negativo"));
  it("'perde selo de compra' counts once", () => expect(scoreSentiment("perde selo de compra").score).toBe(-1));
  it("'ganha selo de compra' is positive", () => expect(s("Petrobras ganha selo de compra")).toBe("positivo"));
  it("'rebaixa para venda' is negative", () => expect(s("Banco rebaixa para venda")).toBe("negativo"));
  it("'perde recomendação de venda' is positive", () => expect(s("Ação perde recomendação de venda")).toBe("positivo"));
  it("'não sobe' is negative", () => expect(s("Bitcoin não sobe após dados")).toBe("negativo"));
  it("'sem queda' is positive", () => expect(s("Mercado fecha sem queda")).toBe("positivo"));
  it("'not bullish' is negative", () => expect(s("Analysts not bullish on ETH")).toBe("negativo"));
  it("'loses buy rating' is negative", () => expect(s("Stock loses buy rating")).toBe("negativo"));
  it("plain 'perde' stays negative", () => expect(s("Real perde força")).toBe("negativo"));
  it("plain positives still work", () => expect(s("Bitcoin dispara e bate recorde")).toBe("positivo"));
  it("neutral stays neutral", () => expect(s("Reunião do Copom nesta quarta")).toBe("neutro"));
});
